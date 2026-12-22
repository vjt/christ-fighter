FROM mcr.microsoft.com/playwright:v1.66.0-noble
RUN mkdir -p /work && cd /work && npm install --no-audit --no-fund @playwright/test@1.66.0 \
 && chmod -R a+rX /work
WORKDIR /work/app
