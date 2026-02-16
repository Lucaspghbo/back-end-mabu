import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  emailConfig,
  getEmailConfig
} from "../controllers/emailConfigController";
import { autenticarToken } from "../middleware/auth";
import { headersSchema } from "../utils/scheme";
import { Hotel } from "@prisma/client";

export async function emailConfigRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/emailConfig",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Create And Update Email Config",
        tags: ["Email Config"],
        headers: headersSchema,
        body: z.object({
          nome: z.string(),
          email: z
            .string()
            .email()
            .transform((val) => val.toLowerCase()),
          senha: z.string(),
          host: z.string(),
          port: z.number(),
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        response: {
          200: z.object({
            id: z.string().cuid(),
            nome: z.string(),
            email: z.string(),
            senha: z.string(),
            host: z.string(),
            port: z.number(),
            hotel: z.nativeEnum(Hotel)
          }),
          400: z.object({
            message: z.string()
          })
        }
      }
    },
    emailConfig
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/emailConfig",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Get Email Config",
        tags: ["Email Config"],
        querystring: z.object({
          hotel: z.nativeEnum(Hotel).default("MABU_THERMAS")
        }),
        headers: headersSchema,
        response: {
          200: z.object({
            nome: z.string().nullable(),
            email: z
              .string()
              .email()
              .transform((val) => val.toLowerCase())
              .nullable(),
            senha: z.string().nullable(),
            host: z.string().nullable(),
            port: z.number().nullable(),
            hotel: z.nativeEnum(Hotel)
          }),
          400: z.object({
            message: z.string()
          })
        }
      }
    },
    getEmailConfig
  );
}
