# Builds dragon-server as one static binary on an empty image (about 3 MB).
#   docker build -t dragon-server server/
FROM rust:1-alpine AS build
RUN apk add --no-cache musl-dev
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked && mkdir -p /out/data && cp target/release/dragon-server /out/ && chown 10001:10001 /out/data

# Only the binary, for the release files: docker buildx build --target bin --output type=local,dest=out .
FROM scratch AS bin
COPY --from=build /out/dragon-server /dragon-server

FROM scratch
LABEL org.opencontainers.image.source=https://github.com/rajeevan/Dragon-Island
LABEL org.opencontainers.image.description="Dragon Island's small server: encrypted progress sync and playing together"
COPY --from=build /out/dragon-server /dragon-server
# A new named volume takes this folder's owner, so the server can write without root.
COPY --from=build --chown=10001:10001 /out/data /data
USER 10001:10001
ENV DATA_DIR=/data PORT=8787
EXPOSE 8787
VOLUME /data
HEALTHCHECK --interval=30s --timeout=5s CMD ["/dragon-server", "health"]
ENTRYPOINT ["/dragon-server"]
CMD ["serve"]
