#!/bin/sh
echo "Installing dependencies \n"
asdf install
asdf plugin add ruby
asdf plugin add nodejs
asdf plugin add python
asdf install

if asdf plugin list 2>/dev/null | grep -qx yarn; then
  echo "Removing legacy asdf yarn plugin; yarn is now managed by corepack."
  asdf plugin remove yarn
fi

corepack enable
# Installs the Yarn version pinned by packageManager in package.json.
corepack install
asdf reshim nodejs

echo "Running yarn install \n"
yarn install

echo "Installing commit hooks \n"
yarn prepare

echo "Bundling source \n"
(cd playbook; bundle)

echo "Bundling website \n"
(cd playbook-website; bundle)

echo "Compiling webpack bundle \n"
rm -rf playbook/dist
(cd playbook; yarn release)

echo "Generating docs metadata (schemas, global props values, playgrounds) \n"
yarn generate:docs-metadata

echo "\nSetup complete!"
