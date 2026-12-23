#!/usr/bin/env bash
# Pages that are published, loaded over a line that is slow for real: the browser runs in a network namespace of its own, and the kernel holds back what goes
# in and out of it (tc netem: so many bits a second, so many ms each way, a queue of QUEUE packets). The server at the other end feels it, as it feels a phone,
# and what it sends first is what arrives first. The browser's own throttle cannot show that: it delays what has arrived already.
#   sudo tools/perf/line.sh <url>...        on a machine of CI (.github/workflows/perf.yml, by hand), never on a shared one: it changes the network of the machine
set -euo pipefail
[ "$(id -u)" -eq 0 ] && [ -n "${SUDO_USER:-}" ] || { echo "run it with sudo" >&2; exit 2; }
NS=slow QUEUE=100
LINES=('1.6 0.8 75' '4 2 50' '10 5 30') # Mbit a second down and up, ms each way

ip netns add $NS
# No IPv6 in there: its address comes a moment after the link is up, the browser takes that for a change of network and gives up what it was loading (seen: ERR_NETWORK_CHANGED).
ip netns exec $NS sysctl -qw net.ipv6.conf.all.disable_ipv6=1 net.ipv6.conf.default.disable_ipv6=1
ip link add ${NS}0 type veth peer name ${NS}1
ip link set ${NS}1 netns $NS
ip addr add 10.199.0.1/24 dev ${NS}0; ip link set ${NS}0 up
ip -n $NS addr add 10.199.0.2/24 dev ${NS}1; ip -n $NS link set ${NS}1 up; ip -n $NS link set lo up
ip -n $NS route add default via 10.199.0.1
# whole packets, one by one: joined ones would go through the queue as one
ethtool -K ${NS}0 tso off gso off gro off >/dev/null; ip netns exec $NS ethtool -K ${NS}1 tso off gso off gro off >/dev/null
sysctl -qw net.ipv4.ip_forward=1
iptables -t nat -A POSTROUTING -s 10.199.0.0/24 ! -o ${NS}0 -j MASQUERADE
iptables -I FORWARD -i ${NS}0 -j ACCEPT; iptables -I FORWARD -o ${NS}0 -j ACCEPT
mkdir -p /etc/netns/$NS; echo 'nameserver 1.1.1.1' > /etc/netns/$NS/resolv.conf

inside() { ip netns exec $NS sudo -u "$SUDO_USER" env "PATH=$PATH" "HOME=$(getent passwd "$SUDO_USER" | cut -d: -f6)" "$@"; }
for I in "${!LINES[@]}"; do
  read -r DOWN UP MS <<< "${LINES[$I]}"
  [ -z "${RATES:-}" ] || [[ " $RATES " == *" $DOWN "* ]] || continue
  WHOLE=; [ "$I" -lt $((${#LINES[@]} - 1)) ] || WHOLE=1 # on the last line, the fastest: each page to its end too
  tc qdisc replace dev ${NS}0 root netem rate "${DOWN}mbit" delay "${MS}ms" limit $QUEUE       # towards the browser
  # no more on its way than the line holds, and a quarter: what has left the server cannot be taken back, and the live server keeps that short (measured: share.mjs)
  ip route change 10.199.0.0/24 dev ${NS}0 proto kernel scope link src 10.199.0.1 cwnd lock "$(awk "BEGIN { print int($DOWN * 1e6 / 8 * 2 * $MS / 1000 * 1.25 / 1448) + 1 }")"
  tc -n $NS qdisc replace dev ${NS}1 root netem rate "${UP}mbit" delay "${MS}ms" limit $QUEUE  # from it
  inside "WHOLE=$WHOLE" node "${SCRIPT:-tools/perf/line.mjs}" "$DOWN Mbit, $((2 * MS)) ms" "$@" # SCRIPT: another look over the same lines (tools/perf/place.mjs)
done
