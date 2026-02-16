import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  createCotacao,
  deleteCotacao,
  getAllCotacoesOfUser,
  updateCotacao
} from "../controllers/cotacaoController";
import { autenticarToken } from "../middleware/auth";
import { headersSchema } from "../utils/scheme";
import { Hotel } from "@prisma/client";

export async function cotacaoRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/cotacao",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Create a new cotacao",
        description: "Create a new cotacao of User",
        tags: ["Cotacao"],
        headers: headersSchema,
        body: z.object({
          nomeUsuario: z.string(),
          emailUsuario: z.string(),
          suite: z.string().nullish(),
          checkIn: z.string(),
          checkOut: z.string(),
          porcentagemDesconto: z.number().default(30),
          adultos: z.number().default(0),
          criancas: z.number().default(0),
          quantidadeDeQuartos: z.number().default(0),
          precoCafeDaManha: z.number().default(0),
          precoCafeEJantar: z.number().default(0),
          precoPensaoCompleta: z.number().default(0),
          cotacaoCriancasInfoIdade: z.array(z.number()).default([]),
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        response: {
          200: z.object({
            id: z.string().cuid(),
            nomeUsuario: z.string(),
            emailUsuario: z.string(),
            suite: z.string().nullish(),
            porcentagemDesconto: z.number().default(30),
            checkIn: z.string(),
            checkOut: z.string(),
            adultos: z.number(),
            criancas: z.number(),
            quantidadeDeQuartos: z.number(),
            precoCafeDaManha: z.number(),
            precoCafeEJantar: z.number(),
            precoPensaoCompleta: z.number(),
            usuarioId: z.string().cuid(),
            cotacaoCriancasInfoIdade: z.array(z.number()).default([]),
            hotel: z.nativeEnum(Hotel)
          }),
          400: z.object({
            error: z.string()
          }),
          401: z.object({
            error: z.string()
          })
        }
      }
    },
    createCotacao
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/cotacoes",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "List all cotacoes of User",
        description:
          "List all cotacoes of User, for search use querystring valor to search nomeUsuario and emailUsuario",
        tags: ["Cotacao"],
        headers: headersSchema,
        querystring: z.object({
          valor: z.string().optional().nullable(),
          page: z.coerce.number().optional().default(1),
          pageSize: z.coerce.number().optional().default(20),
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        response: {
          200: z.object({
            cotacoes: z
              .array(
                z.object({
                  id: z.string().cuid(),
                  nomeUsuario: z.string(),
                  emailUsuario: z.string(),
                  suite: z.string().nullish(),
                  checkIn: z.string(),
                  checkOut: z.string(),
                  porcentagemDesconto: z.number().default(30),
                  adultos: z.number(),
                  criancas: z.number(),
                  quantidadeDeQuartos: z.number(),
                  precoCafeDaManha: z.number(),
                  precoCafeEJantar: z.number(),
                  precoPensaoCompleta: z.number(),
                  usuarioId: z.string().cuid(),
                  cotacaoCriancasInfoIdade: z.array(z.number()).default([]),
                  createdAt: z.string(),
                  hotel: z.nativeEnum(Hotel)
                })
              )
              .default([]),
            pagination: z.object({
              total: z.number().default(0),
              totalPages: z.number().default(0),
              currentPage: z.number().default(0)
            })
          }),
          400: z.object({
            error: z.string()
          }),
          401: z.object({
            error: z.string()
          })
        }
      }
    },
    getAllCotacoesOfUser
  );

  app.withTypeProvider<ZodTypeProvider>().put(
    "/cotacao/:id",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Update a cotacao, Admins can update any cotacao",
        description: "Update a cotacao of User, Admins can update any cotacao",
        tags: ["Cotacao"],
        headers: headersSchema,
        params: z.object({
          id: z.string().cuid()
        }),
        body: z.object({
          nomeUsuario: z.string().optional(),
          emailUsuario: z.string().optional(),
          suite: z.string().nullish(),
          checkIn: z.string().optional(),
          checkOut: z.string().optional(),
          porcentagemDesconto: z.number().optional().default(30),
          adultos: z.number().optional(),
          criancas: z.number().optional(),
          quantidadeDeQuartos: z.number().optional(),
          precoCafeDaManha: z.number().optional(),
          precoCafeEJantar: z.number().optional(),
          precoPensaoCompleta: z.number().optional(),
          cotacaoCriancasInfoIdade: z.array(z.number()).default([]),
          hotel: z.nativeEnum(Hotel).optional()
        }),
        response: {
          200: z.object({
            id: z.string().cuid(),
            nomeUsuario: z.string(),
            emailUsuario: z.string(),
            suite: z.string().nullish(),
            checkIn: z.string(),
            checkOut: z.string(),
            porcentagemDesconto: z.number().default(30),
            adultos: z.number(),
            criancas: z.number(),
            quantidadeDeQuartos: z.number(),
            precoCafeDaManha: z.number(),
            precoCafeEJantar: z.number(),
            precoPensaoCompleta: z.number(),
            usuarioId: z.string().cuid(),
            cotacaoCriancasInfoIdade: z.array(z.number()).default([]),
            createdAt: z.string(),
            hotel: z.nativeEnum(Hotel)
          }),
          400: z.object({
            error: z.string()
          }),
          401: z.object({
            error: z.string()
          }),
          404: z.object({
            error: z.string()
          })
        }
      }
    },
    updateCotacao
  );

  app.withTypeProvider<ZodTypeProvider>().delete(
    "/cotacao/:id",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Delete a cotacao of User, Admins can delete any cotacao",
        description: "Delete a cotacao of User, Admins can delete any cotacao",
        tags: ["Cotacao"],
        headers: headersSchema,
        params: z.object({
          id: z.string().cuid()
        }),
        response: {
          204: z.object({
            message: z.string()
          }),
          400: z.object({
            error: z.string()
          }),
          401: z.object({
            error: z.string()
          }),
          404: z.object({
            error: z.string()
          })
        }
      }
    },
    deleteCotacao
  );
}
