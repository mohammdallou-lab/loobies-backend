# Loobies modification: upgrade the bundled Baileys client to its fixed stable release.
# Keep Evolution's application and REST contract on the reviewed 2.3.8 release.
FROM evoapicloud/evolution-api:v2.3.8@sha256:b2712c06caf333c7a7ade3bbbdd25f70c32abb74537ec75f786c24c99675deb3

WORKDIR /evolution
RUN npm install --omit=dev --ignore-scripts --save-exact --no-audit --no-fund baileys@7.0.0 \
    && node -e "if(require('baileys/package.json').version !== '7.0.0') process.exit(1)" \
    && npm cache clean --force
