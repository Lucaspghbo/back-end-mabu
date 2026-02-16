import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { autenticarToken } from "../middleware/auth";
import { headersSchema } from "../utils/scheme";
import {
  getInfoDashboard,
  getInfoDashboardByAdmin,
  getUsersForDashboardAdmin
} from "../controllers/DashboardController";
import { Hotel } from "@prisma/client";

export async function Dashboard(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/userDashboard",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Get user dashboard",
        description: "Get user dashboard",
        tags: ["User Dashboard"],
        querystring: z.object({
          dataInicial: z.string().optional(),
          dataFinal: z.string().optional(),
          status: z
            .enum(["TODOS", "PENDENTE", "CONFIRMADA", "CANCELADA"]).default("TODOS"),
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        headers: headersSchema,
        response: {
          200: z.object({
            qtdCotacoes: z.number(),
            qtdReservas: z.number(),
            reservasPendentes: z.number(),
            reservasConfirmadas: z.number(),
            reservasCanceladas: z.number(),
            dadosGrafico: z.array(z.object({
              data: z.string(),
              cotacoes: z.number(),
              reservas: z.number()
            })).default([]),
            totaisGrafico: z.object({
              totalCotacoes: z.number(),
              totalReservas: z.number()
            })
          })
        }
      }
    },
    getInfoDashboard
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/dashboard/admin/getUsers",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Get Users info by admin",
        tags: ["Admin Dashboard"],
        description:
          "Get Users info by admin, with optional filter by valor, for search by name or email",
        headers: headersSchema,
        querystring: z.object({
          valor: z.string().optional().nullable(),
          page: z.coerce.number().optional().default(1),
          pageSize: z.coerce.number().optional().default(20),
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        response: {
          200: z
            .array(
              z.object({
                id: z.string(),
                nome: z.string(),
                email: z.string()
              })
            )
            .default([])
        }
      }
    },
    getUsersForDashboardAdmin
  );

  app.withTypeProvider<ZodTypeProvider>().get(
    "/dashboard/admin/getUser/:usuarioId",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Get dashboard",
        description: "Get dashboard by admin",
        tags: ["Admin Dashboard"],
        headers: headersSchema,
        params: z.object({
          usuarioId: z.string().cuid()
        }),
        querystring: z.object({
          dataInicial: z.string().optional(),
          dataFinal: z.string().optional(),
          status: z.enum(["TODOS", "PENDENTE", "CONFIRMADA", "CANCELADA"]).default("TODOS"),
          hotel: z.nativeEnum(Hotel).optional().default("MABU_THERMAS")
        }),
        response: {
          200: z.object({
            qtdCotacoes: z.number(),
            qtdReservas: z.number(),
            reservasPendentes: z.number(),
            reservasConfirmadas: z.number(),
            reservasCanceladas: z.number(),
            dadosGrafico: z.array(z.object({
              data: z.string(),
              cotacoes: z.number(),
              reservas: z.number()
            })).default([]),
            totaisGrafico: z.object({
              totalCotacoes: z.number(),
              totalReservas: z.number()
            })
          })
        }
      }
    },
    getInfoDashboardByAdmin
  );
}
