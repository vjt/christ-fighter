#!/usr/bin/python3
"""kiosk.py URL [SCRIPT.js...] — one web page full screen in WebKitGTK, and nothing that is not of its site.
The page's console goes to stdout. The scripts, for tests, run before the page's own.
Batocera starts it as root: it lets the user batocera on the screen, then goes on as him. The screen is X: Batocera has it
in every build, Xorg in the common one and Xwayland in those with labwc."""
import ctypes
import os
import pwd
import sys
from urllib.parse import urlsplit


def let_in(display, name):
    """xhost +si:localuser:<name>, which Batocera does not have."""
    class Address(ctypes.Structure):
        _fields_ = [('typelength', ctypes.c_int), ('valuelength', ctypes.c_int), ('type', ctypes.c_char_p), ('value', ctypes.c_char_p)]

    class Host(ctypes.Structure):
        _fields_ = [('family', ctypes.c_int), ('length', ctypes.c_int), ('address', ctypes.POINTER(Address))]

    x = ctypes.CDLL('libX11.so.6')
    x.XOpenDisplay.restype = ctypes.c_void_p
    screen = x.XOpenDisplay(display.encode())
    if not screen:
        sys.exit(f'no X screen at {display}')
    who = Address(9, len(name), b'localuser', name.encode())
    x.XAddHost(ctypes.c_void_p(screen), ctypes.byref(Host(5, 0, ctypes.pointer(who))))    # 5 = FamilyServerInterpreted
    x.XCloseDisplay(ctypes.c_void_p(screen))


def passable(path):
    """Batocera makes some directories for root alone (where it mounts a .squashfs, where the sound server listens): whoever is inside must get to path."""
    while path != '/':
        path = os.path.dirname(path)
        mode = os.stat(path).st_mode & 0o7777
        if not mode & 0o001:
            os.chmod(path, mode | 0o001)


if os.getuid() == 0:
    user = pwd.getpwnam('batocera')
    env = {k: v for k, v in os.environ.items() if k not in ('WAYLAND_DISPLAY', 'DBUS_SESSION_BUS_ADDRESS')}
    env.setdefault('DISPLAY', ':0')
    env.update(HOME='/userdata/saves/ports/christ-fighter', XDG_CACHE_HOME='/userdata/system/cache/christ-fighter',
               XDG_RUNTIME_DIR=f'/run/user/{user.pw_uid}', PULSE_SERVER='unix:/run/pulse/native', USER=user.pw_name)
    let_in(env['DISPLAY'], user.pw_name)
    os.umask(0o022)
    os.makedirs(env['XDG_RUNTIME_DIR'], mode=0o700, exist_ok=True)
    os.chown(env['XDG_RUNTIME_DIR'], user.pw_uid, user.pw_gid)
    for key in 'HOME', 'XDG_CACHE_HOME':
        try:
            os.makedirs(env[key], exist_ok=True)
            os.chown(env[key], user.pw_uid, user.pw_gid)
            passable(env[key])
        except PermissionError:    # exFAT has no owners: nothing is kept from a game to the next
            env[key] = env['XDG_RUNTIME_DIR']
    passable(os.getcwd())
    os.chmod('/var/tmp', 0o1777)    # WebKit's player keeps a film there while it comes, and on Batocera only root may write in it
    passable('/run/pulse/native')
    os.initgroups(user.pw_name, user.pw_gid)
    os.setgid(user.pw_gid)
    os.setuid(user.pw_uid)
    os.execve(sys.executable, [sys.executable, *sys.argv], env)

cache = os.environ.get('XDG_CACHE_HOME') or os.path.join(os.environ['HOME'], '.cache')
os.environ.setdefault('GST_REGISTRY', os.path.join(cache, 'gstreamer.bin'))

import gi  # noqa: E402
gi.require_version('Gtk', '3.0')
gi.require_version('WebKit2', '4.1')
from gi.repository import Gtk, WebKit2  # noqa: E402

NO_THANKS = 'https://www.disney.it/'    # where the button NO GRAZIE of the notice before the game goes (index.html)
url, scripts = sys.argv[1], sys.argv[2:]
context = WebKit2.WebContext(website_data_manager=WebKit2.WebsiteDataManager(
    base_data_directory=os.path.join(os.environ['HOME'], 'webkit'), base_cache_directory=os.path.join(cache, 'webkit')))
content = WebKit2.UserContentManager()
content.add_style_sheet(WebKit2.UserStyleSheet('* { cursor: none !important }', WebKit2.UserContentInjectedFrames.ALL_FRAMES,
                                               WebKit2.UserStyleLevel.USER, None, None))
for script in scripts:
    content.add_script(WebKit2.UserScript(open(script).read(), WebKit2.UserContentInjectedFrames.TOP_FRAME,
                                          WebKit2.UserScriptInjectionTime.START, None, None))
view = WebKit2.WebView(web_context=context, user_content_manager=content,
                       website_policies=WebKit2.WebsitePolicies(autoplay=WebKit2.AutoplayPolicy.ALLOW))
view.get_settings().set_enable_write_console_messages_to_stdout(True)
view.get_settings().set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
status = 0


def policy(_, decision, kind):
    """A link that leaves the site has no way back with a pad: it does nothing. But who says NO GRAZIE to the game leaves it."""
    if kind == WebKit2.PolicyDecisionType.RESPONSE:
        return False
    target = decision.get_navigation_action().get_request().get_uri()
    if kind == WebKit2.PolicyDecisionType.NAVIGATION_ACTION and (target == 'about:blank' or urlsplit(target)[:2] == urlsplit(url)[:2]):
        return False
    if target == NO_THANKS:
        Gtk.main_quit()
    decision.ignore()
    return True


def crashed(_, reason):
    global status
    status = 1
    print('the web process is gone:', reason.value_nick, file=sys.stderr)
    Gtk.main_quit()


view.connect('decide-policy', policy)
view.connect('web-process-terminated', crashed)
view.connect('context-menu', lambda *_: True)
view.connect('close', Gtk.main_quit)
window = Gtk.Window(title='Christ Fighter')
window.connect('destroy', Gtk.main_quit)
window.add(view)
window.fullscreen()
window.show_all()
view.grab_focus()
view.load_uri(url)
Gtk.main()
sys.exit(status)
