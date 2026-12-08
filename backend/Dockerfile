FROM maven:3.9-eclipse-temurin-17-alpine AS build
WORKDIR /workspace
COPY pom.xml .
COPY src src
RUN mvn -DskipTests package

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
ENV PORT=8080
COPY --from=build /workspace/target/marketplace-api-1.0.0.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=65.0","-XX:+UseSerialGC","-Xss256k","-XX:+TieredCompilation","-XX:TieredStopAtLevel=1","-Djava.security.egd=file:/dev/./urandom","-jar","app.jar"]
