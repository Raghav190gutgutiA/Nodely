# syntax=docker/dockerfile:1.7
# Shared multi-stage Dockerfile for every Nodely microservice.
# Usage: docker build --build-arg SERVICE=userService -t nodely/user-service .

ARG SERVICE

# ---------- build stage ----------
FROM maven:3.9-eclipse-temurin-21 AS build
ARG SERVICE
WORKDIR /build
COPY ${SERVICE}/pom.xml .
RUN --mount=type=cache,target=/root/.m2,sharing=locked mvn -B -q dependency:go-offline || true
COPY ${SERVICE}/src ./src
RUN --mount=type=cache,target=/root/.m2,sharing=locked mvn -B -q package -DskipTests \
    && cp target/*.jar /build/app.jar

# ---------- runtime stage ----------
FROM eclipse-temurin:21-jre
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 1001 --create-home nodely \
    && mkdir -p /data/uploads && chown nodely /data/uploads
WORKDIR /app
COPY --from=build /build/app.jar app.jar
USER nodely
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -XX:TieredStopAtLevel=1"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
