# syntax=docker/dockerfile:1.7
ARG EMSDK_VERSION=6.0.7
FROM emscripten/emsdk:${EMSDK_VERSION} AS toolchain
ARG EMSDK_VERSION
ARG EMSCRIPTEN_COMMIT
ENV DEBIAN_FRONTEND=noninteractive \
    EMSDK_VERSION=${EMSDK_VERSION} \
    EMSCRIPTEN_COMMIT=${EMSCRIPTEN_COMMIT}
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl xz-utils make pkg-config autoconf automake libtool git && \
    rm -rf /var/lib/apt/lists/* && \
    test "$(emcc -dumpversion)" = "$EMSDK_VERSION" && emcc --version | grep -q "$EMSCRIPTEN_COMMIT"

FROM toolchain AS source
ARG GHOSTSCRIPT_VERSION
ARG GHOSTSCRIPT_SOURCE_URL
ARG GHOSTSCRIPT_SOURCE_SHA256
ENV GHOSTSCRIPT_VERSION=${GHOSTSCRIPT_VERSION} \
    GHOSTSCRIPT_SOURCE_URL=${GHOSTSCRIPT_SOURCE_URL} \
    GHOSTSCRIPT_SOURCE_SHA256=${GHOSTSCRIPT_SOURCE_SHA256}
RUN --mount=type=bind,source=scripts/fetch-ghostscript.sh,target=/fetch-ghostscript.sh \
    --mount=type=bind,source=docker,target=/local \
    bash /fetch-ghostscript.sh "/local/ghostscript-${GHOSTSCRIPT_VERSION}.tar.xz"

# Collect source notices without tying the compiler cache to documentation.
FROM source AS notices
RUN --mount=type=bind,source=scripts/stage-notices.py,target=/stage-notices.py \
    python3 /stage-notices.py /src/ghostscript /notices

FROM source AS build
ARG BUILDER_VERSION
ARG GHOSTSCRIPT_VERSION
ARG GHOSTSCRIPT_REF
ARG GHOSTSCRIPT_COMMIT
ARG GHOSTSCRIPT_SOURCE_SHA256
ARG GHOSTSCRIPT_REPOSITORY
ARG PROFILE=browser-full
ENV BUILDER_VERSION=${BUILDER_VERSION} \
    GHOSTSCRIPT_VERSION=${GHOSTSCRIPT_VERSION} \
    GHOSTSCRIPT_REF=${GHOSTSCRIPT_REF} \
    GHOSTSCRIPT_COMMIT=${GHOSTSCRIPT_COMMIT} \
    GHOSTSCRIPT_SOURCE_SHA256=${GHOSTSCRIPT_SOURCE_SHA256} \
    GHOSTSCRIPT_REPOSITORY=${GHOSTSCRIPT_REPOSITORY} \
    PROFILE=${PROFILE}
RUN --mount=type=bind,source=profiles,target=/workspace/profiles \
    --mount=type=bind,source=scripts/build-full.sh,target=/build-full.sh \
    bash /build-full.sh

# Wrapper and test changes can use the cached compilation.
FROM scratch AS export
COPY --from=build /out/ /
COPY --from=source /src/source/ /source/
COPY --from=notices /notices/ /THIRD-PARTY-LICENSES/
COPY runtime/browser-ghostscript.js runtime/wasm-zoo.mjs runtime/wasm-zoo.d.mts /
COPY tests/smoke-test.html tests/fixtures/smoke-input.pdf /
