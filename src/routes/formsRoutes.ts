import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  createFormsDados,
  getFormsDados,
  patchRegistered
} from "../controllers/formsController";
import moment from "moment-timezone";
import { errorResponseSchema } from "../utils/errorZod";

const formatDate = (date: string | Date | null) => {
  if (!date) return null;
  return moment(date).tz("America/Sao_Paulo").format("DD-MM-YYYY HH:mm");
};

export const reservaResponseSchema = {
  id: z.string().cuid(),
  nomeCompleto: z.string(),
  email: z.string().email(),
  telefone: z.string(),
  checkIn: z.string(),
  checkOut: z.string(),
  NumeroQuartos: z.number().int().default(0),
  adultos: z.number().int().default(0),
  criancas: z.number().int().default(0),
  isRegistered: z.boolean().default(false),
  createdAt: z.string().or(z.date()).nullable().transform(formatDate)
};

const reservaRequestSchema = z
  .object(reservaResponseSchema)
  .omit({ id: true, createdAt: true, isRegistered: true });

export async function formsRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/forms/dados",
    {
      schema: {
        summary: "Retorna todos os dados do Formulário",
        tags: ["FORMS"],
        headers: z.object({
          authorization: z.string({ message: "Token não fornecido" })
        }),
        response: {
          200: z
            .array(
              z.object({
                ...reservaResponseSchema
              })
            )
            .default([]),
          400: errorResponseSchema,
          401: z.object({
            error: z.string()
          })
        }
      }
    },
    getFormsDados
  );

  app.withTypeProvider<ZodTypeProvider>().post(
    "/forms/dados",
    {
      schema: {
        summary: "Registro de dados do Formulário",
        tags: ["FORMS"],
        body: reservaRequestSchema,
        response: {
          200: z.object({
            ...reservaResponseSchema
          }),
          400: errorResponseSchema,
          401: z.object({
            error: z.string()
          })
        }
      }
    },
    createFormsDados
  );

  app.withTypeProvider<ZodTypeProvider>().patch(
    "/forms/registered/:id",
    {
      schema: {
        summary: "Atualiza o valor de isRegistered do Formulário",
        tags: ["FORMS"],
        params: z.object({
          id: z.string({ message: "ID não fornecido" })
        }),
        response: {
          200: z.object({
            ...reservaResponseSchema
          }),
          400: errorResponseSchema,
          401: z.object({
            error: z.string()
          })
        }
      }
    },
    patchRegistered
  );
}
