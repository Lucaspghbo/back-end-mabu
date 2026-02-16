import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  confirmarOnline,
  createUser,
  deleteUser,
  getUser,
  listUsers,
  loginUser,
  updateUser
} from "../controllers/userController";
import {
  upsertDadosPagamento,
  getDadosPagamento
} from "../controllers/dadosPagamentoController";
import { autenticarToken } from "../middleware/auth";
import { headersSchema } from "../utils/scheme";
import { Hotel } from "@prisma/client";

export async function userRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/login",
    {
      schema: {
        summary: "Login",
        tags: ["Users"],
        body: z.object({
          email: z
            .string()
            .email()
            .transform((val) => val.toLowerCase()),
          password: z.string().min(6)
        }),
        response: {
          200: z.object({
            token: z.string(),
            id: z.string().cuid(),
            nome: z.string().nullable(),
            email: z.string(),
            isAdmin: z.boolean(),
            createdAt: z.string(),
            updatedAt: z.string(),
            linkWhatsApp: z.string().nullable(),
            isOnline: z.boolean(),
            lastOnline: z.string().nullable(),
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
    loginUser
  );

  app.withTypeProvider<ZodTypeProvider>().post(
    "/confirmarOnline",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Confirmação que o usuário está online",
        description: "Rota para confirmar que o usuário está online",
        tags: ["Users"],
        response: {
          200: z.object({
            id: z.string().cuid(),
            isOnline: z.boolean(),
            lastOnline: z.string().nullable()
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
    confirmarOnline
  );

  app.withTypeProvider<ZodTypeProvider>().post(
    "/user",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Create a new user",
        tags: ["Users"],
        headers: headersSchema,
        body: z.object({
          nome: z.string().optional().nullable(),
          email: z
            .string()
            .email()
            .transform((val) => val.toLowerCase()),
          password: z.string().min(6),
          isAdmin: z.boolean().default(false),
          linkWhatsApp: z.string().optional().nullable(),
          hotel: z.nativeEnum(Hotel).default("MABU_THERMAS")
        }),
        response: {
          201: z.object({
            id: z.string().cuid(),
            nome: z.string(),
            email: z.string(),
            isAdmin: z.boolean(),
            createdAt: z.string(),
            updatedAt: z.string(),
            linkWhatsApp: z.string().nullable(),
            hotel: z.nativeEnum(Hotel)
          }),
          400: z.object({
            error: z.string()
          })
        }
      }
    },
    createUser
  );

  app.withTypeProvider<ZodTypeProvider>().put(
    "/user/:id",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Update a user",
        tags: ["Users"],
        params: z.object({
          id: z.string()
        }),
        headers: headersSchema,
        body: z.object({
          nome: z.string().optional().nullable(),
          email: z.string().email().optional().nullable(),
          password: z.string().min(6).optional().nullable(),
          isAdmin: z.boolean().optional().nullable(),
          linkWhatsApp: z.string().nullable(),
          hotel: z.nativeEnum(Hotel).optional()
        }),
        response: {
          200: z.object({
            id: z.string().cuid(),
            nome: z.string(),
            email: z.string(),
            isAdmin: z.boolean(),
            createdAt: z.string(),
            updatedAt: z.string(),
            linkWhatsApp: z.string().nullable(),
            hotel: z.nativeEnum(Hotel)
          }),
          400: z.object({
            error: z.string()
          }),
          404: z.object({
            error: z.string()
          })
        }
      }
    },
    updateUser
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/users",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "List all users",
        tags: ["Users"],
        headers: headersSchema,
        querystring: z.object({
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        response: {
          200: z
            .array(
              z.object({
                id: z.string().cuid(),
                nome: z.string().nullable(),
                email: z.string(),
                isAdmin: z.boolean(),
                createdAt: z.string(),
                updatedAt: z.string(),
                linkWhatsApp: z.string().nullable(),
                isOnline: z.boolean(),
                lastOnline: z.string().nullable(),
                hotel: z.nativeEnum(Hotel)
              })
            )
            .default([]),
          404: z.object({
            error: z.string()
          })
        }
      }
    },
    listUsers
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/user",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Get a user",
        tags: ["Users"],
        headers: headersSchema,
        response: {
          200: z.object({
            id: z.string().cuid(),
            nome: z.string().nullable(),
            email: z.string(),
            isAdmin: z.boolean(),
            createdAt: z.string(),
            updatedAt: z.string(),
            linkWhatsApp: z.string().nullable(),
            hotel: z.nativeEnum(Hotel)
          }),
          404: z.object({
            error: z.string()
          })
        }
      }
    },
    getUser
  );

  app.withTypeProvider<ZodTypeProvider>().delete(
    "/user/:id",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Delete a user",
        tags: ["Users"],
        params: z.object({
          id: z.string()
        }),
        headers: headersSchema,
        response: {
          204: z.object({
            message: z.string()
          }),
          400: z.object({
            error: z.string()
          }),
          404: z.object({
            error: z.string()
          })
        }
      }
    },
    deleteUser
  );

  app.withTypeProvider<ZodTypeProvider>().post(
    "/dados-pagamento",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Criar ou atualizar dados de pagamento de um hotel",
        description:
          "Se os dados não existirem, cria. Se existirem, atualiza (upsert)",
        tags: ["Dados de Pagamento"],
        headers: headersSchema,
        body: z.object({
          nome: z.string().min(1, "Nome é obrigatório"),
          pix: z.string().min(1, "PIX é obrigatório"),
          nome_setor_financeiro: z
            .string()
            .min(1, "Nome do setor financeiro é obrigatório"),
          hotel: z.nativeEnum(Hotel)
        }),
        response: {
          200: z.object({
            id: z.string(),
            nome: z.string(),
            pix: z.string(),
            nome_setor_financeiro: z.string(),
            hotel: z.nativeEnum(Hotel),
            createdAt: z.string(),
            updatedAt: z.string()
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
    upsertDadosPagamento
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/dados-pagamento",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Buscar todos os dados de pagamento",
        description:
          "Retorna os dados de pagamento de todos os hotéis cadastrados",
        tags: ["Dados de Pagamento"],
        headers: headersSchema,
        response: {
          200: z.array(
            z.object({
              id: z.string(),
              nome: z.string(),
              pix: z.string(),
              nome_setor_financeiro: z.string(),
              hotel: z.nativeEnum(Hotel),
              createdAt: z.string(),
              updatedAt: z.string()
            })
          ),
          400: z.object({
            error: z.string()
          })
        }
      }
    },
    getDadosPagamento
  );
}
