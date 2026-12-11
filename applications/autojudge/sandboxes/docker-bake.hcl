# Builds the sandbox images with BuildKit, e.g. in CI:
#
#   docker buildx bake --load -f docker-bake.hcl
#
# The language images resolve `FROM forseti-sb-base:<VERSION>` to the `base`
# target, so no registry is needed. Production images are built by build.sh.

variable "VERSION" {
  default = "latest"
}

group "default" {
  targets = ["c17", "cpp17", "java21", "kotlin2", "node22", "python312"]
}

target "base" {
  dockerfile = "base.Dockerfile"
  tags       = ["forseti-sb-base:${VERSION}"]
}

target "_language" {
  args = { VERSION = VERSION }
  # BuildKit drops ":latest" when matching named contexts, so the key must be
  # untagged for the default VERSION.
  contexts = {
    (VERSION == "latest" ? "forseti-sb-base" : "forseti-sb-base:${VERSION}") = "target:base"
  }
}

target "c17" {
  inherits   = ["_language"]
  dockerfile = "c17.Dockerfile"
  tags       = ["forseti-sb-c17:${VERSION}"]
}

target "cpp17" {
  inherits   = ["_language"]
  dockerfile = "cpp17.Dockerfile"
  tags       = ["forseti-sb-cpp17:${VERSION}"]
}

target "java21" {
  inherits   = ["_language"]
  dockerfile = "java21.Dockerfile"
  tags       = ["forseti-sb-java21:${VERSION}"]
}

target "kotlin2" {
  inherits   = ["_language"]
  dockerfile = "kotlin2.Dockerfile"
  tags       = ["forseti-sb-kotlin2:${VERSION}"]
}

target "node22" {
  inherits   = ["_language"]
  dockerfile = "node22.Dockerfile"
  tags       = ["forseti-sb-node22:${VERSION}"]
}

target "python312" {
  inherits   = ["_language"]
  dockerfile = "python312.Dockerfile"
  tags       = ["forseti-sb-python312:${VERSION}"]
}
