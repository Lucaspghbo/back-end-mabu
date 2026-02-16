import { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma";
import { Hotel } from "@prisma/client";

interface EmailConfig {
  nome: string;
  email: string;
  senha: string;
  host: string;
  port: number;
  hotel: Hotel;
}

export async function emailConfig(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const isAdmin = (request as any).usuario.isAdmin;

  if (!isAdmin) {
    return reply.code(404).send({ error: "User is not Admin" });
  }

  const { nome, email, senha, host, port, hotel } = request.body as EmailConfig;

  if (!nome || !email || !senha || !host || !port || !hotel) {
    return reply.code(400).send({ error: "Missing parameters" });
  }

  const searchEmailConfig = await prisma.configuracaoEmail.upsert({
    where: { hotel: hotel },
    update: { nome, email, senha, host, port },
    create: { nome, email, senha, host, port, hotel },
    select: {
      id: true,
      nome: true,
      email: true,
      senha: true,
      host: true,
      port: true,
      hotel: true
    }
  });

  return reply.code(200).send({
    id: searchEmailConfig.id,
    nome: searchEmailConfig.nome,
    email: searchEmailConfig.email,
    senha: searchEmailConfig.senha,
    host: searchEmailConfig.host,
    port: searchEmailConfig.port,
    hotel: searchEmailConfig.hotel
  });
}

export async function getEmailConfig(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const isAdmin = (request as any).usuario.isAdmin;
  const { hotel } = request.query as { hotel: Hotel };

  if (!isAdmin) {
    return reply.code(404).send({ error: "User is not Admin" });
  }

  const searchEmailConfig = await prisma.configuracaoEmail.findFirst({
    where: { hotel: hotel },
    select: {
      id: true,
      nome: true,
      email: true,
      senha: true,
      host: true,
      port: true,
      hotel: true
    }
  });

  if (!searchEmailConfig) {
    return reply.code(200).send({
      id: null,
      nome: null,
      email: null,
      senha: null,
      host: null,
      hotel: null
    });
  }

  return reply.code(200).send({
    id: searchEmailConfig?.id ? searchEmailConfig.id : null,
    nome: searchEmailConfig?.nome ? searchEmailConfig.nome : null,
    email: searchEmailConfig?.email ? searchEmailConfig?.email : null,
    senha: searchEmailConfig?.senha ? searchEmailConfig?.senha : null,
    host: searchEmailConfig?.host ? searchEmailConfig?.host : null,
    port: searchEmailConfig?.port ? searchEmailConfig?.port : null,
    hotel: searchEmailConfig?.hotel ? searchEmailConfig?.hotel : null
  });
}
