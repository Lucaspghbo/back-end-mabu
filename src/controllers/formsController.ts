import { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma";

const selectFormsDados = {
  id: true,
  nomeCompleto: true,
  email: true,
  telefone: true,
  checkIn: true,
  checkOut: true,
  NumeroQuartos: true,
  adultos: true,
  criancas: true,
  isRegistered: true,
  createdAt: true
};

export async function getFormsDados(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const authorization = request.headers.authorization;
  if (!authorization || authorization != "mabudesbloqueando") {
    return reply.status(401).send({ error: "Token não fornecido" });
  }

  const searchFormsDados = await prisma.dadosClientesFormulario.findMany({
    orderBy: {
      createdAt: "desc"
    },
    select: selectFormsDados
  });

  if (searchFormsDados.length === 0) {
    return reply.status(200).send([]);
  }

  return reply.send(searchFormsDados);
}

export async function createFormsDados(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const {
    nomeCompleto,
    email,
    telefone,
    checkIn,
    checkOut,
    NumeroQuartos,
    adultos,
    criancas
  } = request.body as {
    nomeCompleto: string;
    email: string;
    telefone: string;
    checkIn: string;
    checkOut: string;
    NumeroQuartos: number;
    adultos: number;
    criancas: number;
  };

  const createUserForms = await prisma.dadosClientesFormulario.create({
    data: {
      nomeCompleto,
      email,
      telefone,
      checkIn,
      checkOut,
      NumeroQuartos,
      adultos,
      criancas
    },
    select: selectFormsDados
  });

  if (!createUserForms) {
    return reply.status(400).send({ error: "Erro ao criar o usuário" });
  }

  return reply.status(200).send(createUserForms);
}

export async function patchRegistered(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { id } = request.params as { id: string };

  const searchFormsDados = await prisma.dadosClientesFormulario.findUnique({
    where: {
      id
    },
    select: {
      id: true,
      isRegistered: true,
    }
  });

  if (!searchFormsDados) {
    return reply.status(400).send({ error: "Usuário não encontrado" });
  }

  const updateUserForms = await prisma.dadosClientesFormulario.update({
    where: {
      id
    },
    data: {
      isRegistered: !searchFormsDados.isRegistered
    },
    select: selectFormsDados
  });

  if (!updateUserForms) {
    return reply.status(400).send({ error: "Erro ao atualizar o usuário" });
  }

  return reply.status(200).send(updateUserForms);
}