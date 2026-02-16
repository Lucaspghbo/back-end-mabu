import { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma";
import { Hotel } from "@prisma/client";
import { z } from "zod";
import moment from "moment-timezone";

const upsertDadosPagamentoSchema = z.object({
  nome: z.string().min(1),
  pix: z.string().min(1),
  nome_setor_financeiro: z.string().min(1),
  hotel: z.nativeEnum(Hotel)
});

export async function upsertDadosPagamento(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    const isAdmin = (request as any).usuario.isAdmin;

    if (!isAdmin) {
      return reply.status(401).send({
        error: "Apenas administradores podem gerenciar dados de pagamento"
      });
    }

    const validatedData = upsertDadosPagamentoSchema.parse(request.body);

    const dadosPagamento = await prisma.dadosPagamento.upsert({
      where: {
        hotel: validatedData.hotel
      },
      update: {
        nome: validatedData.nome,
        pix: validatedData.pix,
        nome_setor_financeiro: validatedData.nome_setor_financeiro
      },
      create: {
        nome: validatedData.nome,
        pix: validatedData.pix,
        nome_setor_financeiro: validatedData.nome_setor_financeiro,
        hotel: validatedData.hotel
      }
    });

    return reply.status(200).send({
      id: dadosPagamento.id,
      nome: dadosPagamento.nome,
      pix: dadosPagamento.pix,
      nome_setor_financeiro: dadosPagamento.nome_setor_financeiro,
      hotel: dadosPagamento.hotel,
      createdAt: moment(dadosPagamento.createdAt)
        .tz("America/Sao_Paulo")
        .format("DD/MM/YYYY HH:mm:ss"),
      updatedAt: moment(dadosPagamento.updatedAt)
        .tz("America/Sao_Paulo")
        .format("DD/MM/YYYY HH:mm:ss")
    });
  } catch (error) {
    console.error("Erro ao criar/atualizar dados de pagamento:", error);

    if (error instanceof z.ZodError) {
      return reply.status(400).send({
        error: error.errors[0].message
      });
    }

    return reply.status(400).send({
      error: "Erro ao processar dados de pagamento"
    });
  }
}

export async function getDadosPagamento(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    const isAdmin = (request as any).usuario.isAdmin;

    if (!isAdmin) {
      return reply.status(401).send({
        error: "Apenas administradores podem visualizar dados de pagamento"
      });
    }

    const dadosPagamento = await prisma.dadosPagamento.findMany({
      orderBy: {
        hotel: "asc"
      }
    });

    const response = dadosPagamento.map((dado) => ({
      id: dado.id,
      nome: dado.nome,
      pix: dado.pix,
      nome_setor_financeiro: dado.nome_setor_financeiro,
      hotel: dado.hotel,
      createdAt: moment(dado.createdAt)
        .tz("America/Sao_Paulo")
        .format("DD/MM/YYYY HH:mm:ss"),
      updatedAt: moment(dado.updatedAt)
        .tz("America/Sao_Paulo")
        .format("DD/MM/YYYY HH:mm:ss")
    }));

    return reply.status(200).send(response);
  } catch (error) {
    console.error("Erro ao buscar dados de pagamento:", error);

    return reply.status(400).send({
      error: "Erro ao buscar dados de pagamento"
    });
  }
}
