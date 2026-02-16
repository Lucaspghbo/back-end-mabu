import fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  jsonSchemaTransform,
  ZodTypeProvider
} from "fastify-type-provider-zod";

import fastifySwagger from "@fastify/swagger";
import fastifySwaggerUI from "@fastify/swagger-ui";
import fastifyCors from "@fastify/cors";
import { errorHandler } from "./error-handler";
import { userRoutes } from "./routes/userRoutes";
import { cotacaoRoutes } from "./routes/cotacaoRoutes";
import { reservaRoutes } from "./routes/reservaRoutes";
import { Dashboard } from "./routes/DashboardRoutes";
import { forgotPasswordRoutes } from "./routes/forgotPassword";
import { envioPDFRoutes } from "./routes/envioPDFRoutes";
import { verificarOnline } from "./utils/verificarOnline";
import { emailConfigRoutes } from "./routes/emailConfigRoutes";
import { formsRoutes } from "./routes/formsRoutes";

const app = fastify();

app.register(fastifyCors, {
  origin: "*"
});

app.withTypeProvider<ZodTypeProvider>();

app.register(fastifySwagger, {
  swagger: {
    consumes: ["application/json", "multipart/form-data"],
    produces: ["application/json"],
    info: {
      title: "pass.in",
      description:
        "Especificações da API para o back-end da aplicação Cotacao Mabu",
      version: "1/"
    }
  },
  transform: jsonSchemaTransform
});

app.register(fastifySwaggerUI, {
  routePrefix: "/docs"
});

app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

app.register(userRoutes);
app.register(forgotPasswordRoutes);
app.register(envioPDFRoutes);
app.register(cotacaoRoutes);
app.register(reservaRoutes);
app.register(Dashboard);
app.register(emailConfigRoutes);
app.register(formsRoutes);

app.setErrorHandler(errorHandler);

verificarOnline();
setInterval(verificarOnline, 360000);

app
  .listen({
    host: "0.0.0.0",
    port: 7001
  })
  .then(() => {
    console.log("🚀 HTTP Server Running!");
  });
