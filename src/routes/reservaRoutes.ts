import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { headersSchema } from "../utils/scheme";
import { z } from "zod";
import { autenticarToken } from "../middleware/auth";
import { createReserva, getReservas, updateReserva, updateStatus } from "../controllers/reservaController";
import { Hotel, Opcao, StatusReserva } from "@prisma/client";

export async function reservaRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/reserva",
    {
      preHandler: autenticarToken,
      schema: {
        summary:
          "Create a new reserva, Admin can create reserva of Cotacao of any User",
        description:
          "Create a new reserva of User, Admin can create reserva of Cotacao of any User",
        tags: ["Reserva"],
        headers: headersSchema,
        body: z.object({
          rgCPF: z.string(),
          telefone: z.string(),
          quantidadeDeAcompanhantes: z.number().default(0),
          adicional: z.string().optional().nullable(),
          valorAdicional: z.number().default(0),
          cotacaoId: z.string(),
          status: z.nativeEnum(StatusReserva).default(StatusReserva.PENDENTE),
          opcao: z.nativeEnum(Opcao),
          reservaAcompanhante: z.array(z.string()).default([]),
          checkoutUrl: z.string().optional().nullable()
        }),
        response: {
          200: z.object({
            id: z.string().cuid(),
            rgCPF: z.string(),
            telefone: z.string(),
            quantidadeDeAcompanhantes: z.number().default(0),
            adicional: z.string().optional().nullable(),
            valorAdicional: z.number().default(0),
            cotacaoId: z.string(),
            status: z.nativeEnum(StatusReserva),
            opcao: z.nativeEnum(Opcao),
            createdAt: z.string(),
            reservaAcompanhante: z.array(z.string()).default([]),
            checkoutUrl: z.string().optional().nullable()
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
    createReserva
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/reservas",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Get all reservas of User",
        description: "Get all reservas of User",
        tags: ["Reserva"],
        querystring: z.object({
          valor: z.string().optional().nullable(),
          page: z.coerce.number().optional().default(1),
          pageSize: z.coerce.number().optional().default(20),
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        headers: headersSchema,
        response: {
          200: z.object({
            reservas: z.array(
              z.object({
                id: z.string().cuid(),
                rgCPF: z.string(),
                telefone: z.string(),
                numeroReserva: z.number(),
                checkoutUrl: z.string().optional().nullable(),
                quantidadeDeAcompanhantes: z.number().default(0),
                adicional: z.string().nullable(),
                valorAdicional: z.number().default(0),
                cotacaoId: z.string().cuid(),
                status: z.nativeEnum(StatusReserva),
                opcao: z.nativeEnum(Opcao),
                createdAt: z.string(),
                updatedAt: z.string(),
                reservaAcompanhante: z.array(z.string()).default([]),
                cotacao: z.object({
                  id: z.string().cuid(),
                  nomeUsuario: z.string(),
                  emailUsuario: z.string(),
                  suite: z.string().nullish(),
                  checkIn: z.string(),
                  checkOut: z.string(),
                  adultos: z.number(),
                  criancas: z.number(),
                  hotel: z.nativeEnum(Hotel),
                  quantidadeDeQuartos: z.number(),
                  precoCafeDaManha: z.number(),
                  precoCafeEJantar: z.number(),
                  precoPensaoCompleta: z.number(),
                  createdAt: z.string()
                })
              })
            ).default([]),
            pagination: z.object({
              total: z.number().default(0),
              totalPages: z.number().default(0),
              currentPage: z.number().default(0),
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
    getReservas
  );

  app.withTypeProvider<ZodTypeProvider>().put(
    "/reserva/:reservaId",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Update status of Reserva",
        description: "Update status of Reserva",
        tags: ["Reserva"],
        headers: headersSchema,
        body: z.object({
          nomeUsuario: z.string().optional().nullable(),
          emailUsuario: z.string().optional().nullable(),
          rgCPF: z.string().optional().nullable(),
          telefone: z.string().optional().nullable(),
          checkoutUrl: z.string().optional().nullable(),
          quantidadeDeAcompanhantes: z.number().optional().nullable(),
          adicional: z.string().optional().nullable(),
          valorAdicional: z.number().optional().nullable(),
          cotacaoId: z.string().optional().nullable(),
          status: z.nativeEnum(StatusReserva).optional().nullable(),
          opcao: z.nativeEnum(Opcao).optional().nullable(),
          reservaAcompanhante: z.array(z.string()).optional().nullable()
        }),
        response: {
          200: z.object({
            id: z.string().cuid(),
            nomeUsuario: z.string(),
            emailUsuario: z.string(),
            rgCPF: z.string(),
            telefone: z.string(),
            numeroReserva: z.number(),
            checkoutUrl: z.string().optional().nullable(),
            quantidadeDeAcompanhantes: z.number().default(0),
            adicional: z.string().nullable(),
            valorAdicional: z.number().default(0),
            cotacaoId: z.string().cuid(),
            status: z.nativeEnum(StatusReserva),
            opcao: z.nativeEnum(Opcao),
            createdAt: z.string(),
            updatedAt: z.string(),
            reservaAcompanhante: z.array(z.string()).default([])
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
    updateReserva
  );

  app.withTypeProvider<ZodTypeProvider>().put(
    "/reserva/:reservaId/updateStatus",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Update status of Reserva",
        description: "Update status of Reserva",
        tags: ["Reserva"],
        headers: headersSchema,
        params: z.object({
          reservaId: z.string().cuid()
        }),
        body: z.object({
          status: z.nativeEnum(StatusReserva)
        }),
        response: {
          200: z.object({
            id: z.string().cuid(),
            rgCPF: z.string(),
            telefone: z.string(),
            quantidadeDeAcompanhantes: z.number().default(0),
            numeroReserva: z.number(),
            adicional: z.string().nullable(),
            valorAdicional: z.number().default(0),
            cotacaoId: z.string().cuid(),
            status: z.nativeEnum(StatusReserva),
            opcao: z.nativeEnum(Opcao),
            createdAt: z.string(),
            updatedAt: z.string(),
            reservaAcompanhante: z.array(z.string()).default([])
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
    updateStatus
  );
}
