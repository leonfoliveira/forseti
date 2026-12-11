#!/bin/bash
set -e

# Autojudge runs sandboxes as <image>:<VERSION>, so tag the images with the app version
VERSION="${VERSION:-latest}"

docker build --no-cache -t "forseti-sb-base:${VERSION}" -f base.Dockerfile .
for language in c17 cpp17 java21 kotlin2 node22 python312; do
  docker build --no-cache --build-arg "VERSION=${VERSION}" -t "forseti-sb-${language}:${VERSION}" -f "${language}.Dockerfile" .
done

docker image prune -f
