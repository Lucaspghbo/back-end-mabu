import bcrypt from "bcrypt";
import { FastifyReply, FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";
import moment from "moment-timezone";

import { Hotel } from "@prisma/client";
import { prisma } from "../lib/prisma";

interface User {
  id: string;
  nome: string;
  email: string;
  password: string;
  isAdmin: boolean;
  linkWhatsApp?: string;
  hotel: Hotel;
}

export async function loginUser(request: FastifyRequest, reply: FastifyReply) {
  const { email, password } = request.body as User;

  try {
    const user = await prisma.usuario.findUnique({
      where: {
        email
      },
      select: {
        id: true,
        nome: true,
        email: true,
        password: true,
        isAdmin: true,
        createdAt: true,
        updatedAt: true,
        linkWhatsApp: true,
        hotel: true
      }
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return reply.code(401).send({ error: "Invalid credentials" });
    }

    if (!process.env.JWT_SECRET) {
      return reply.code(500).send({ error: "JWT secret is not defined" });
    }
    const token = jwt.sign(
      { id: user.id, isAdmin: user.isAdmin, hotel: user.hotel },
      process.env.JWT_SECRET
    );

    const updateOnline = await prisma.usuario.update({
      where: {
        id: user.id
      },
      data: {
        isOnline: true,
        lastOnline: new Date()
      },
      select: {
        isOnline: true,
        lastOnline: true
      }
    });

    if (!updateOnline) {
      return reply.code(400).send({ error: "User not updated" });
    }

    const formattedResponse = {
      token,
      ...user,
      createdAt: moment
        .tz(user.createdAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      updatedAt: moment
        .tz(user.updatedAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      linkWhatsApp: user.linkWhatsApp ?? null,
      isOnline: updateOnline.isOnline,
      lastOnline: moment
        .tz(updateOnline.lastOnline, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      hotel: user.hotel
    };

    return reply.code(200).send(formattedResponse);
  } catch (error) {
    reply.code(500).send({ error: "Internal server error" });
  }
}

export async function confirmarOnline(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const usuarioId = (request as any).usuario.id as string;

  if (!usuarioId) {
    return reply.code(401).send({ error: "Invalid credentials" });
  }

  const updateUser = await prisma.usuario.update({
    where: {
      id: usuarioId
    },
    data: {
      isOnline: true,
      lastOnline: new Date()
    },
    select: {
      id: true,
      isOnline: true,
      lastOnline: true
    }
  });

  if (!updateUser) {
    return reply.code(400).send({ error: "User not updated" });
  }

  return reply.code(200).send({
    id: updateUser.id,
    isOnline: updateUser.isOnline,
    lastOnline: moment
      .tz(updateUser.lastOnline, "America/Sao_Paulo")
      .format("YYYY-MM-DD HH:mm:ss")
  });
}

export async function createUser(request: FastifyRequest, reply: FastifyReply) {
  const { nome, email, password, isAdmin, linkWhatsApp, hotel } =
    request.body as User;

  try {
    const searchUser = await prisma.usuario.findUnique({
      where: {
        email
      }
    });

    if (searchUser) {
      return reply.code(400).send({ error: "User already exists" });
    }

    const createUser = await prisma.usuario.create({
      data: {
        nome,
        email,
        password: await bcrypt.hash(password, 6),
        isAdmin,
        linkWhatsApp: linkWhatsApp ? linkWhatsApp : null,
        hotel
      },
      select: {
        id: true,
        nome: true,
        email: true,
        isAdmin: true,
        createdAt: true,
        updatedAt: true,
        linkWhatsApp: true,
        hotel: true
      }
    });

    if (!createUser) {
      return reply.code(400).send({ error: "User not created" });
    }

    const formattedResponse = {
      ...createUser,
      createdAt: moment
        .tz(createUser.createdAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      updatedAt: moment
        .tz(createUser.updatedAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      hotel: createUser.hotel
    };

    return reply.code(201).send(formattedResponse);
  } catch (error) {
    reply.code(500).send({ error: "Internal server error" });
  }
}

export async function updateUser(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as User;
  const isAdminUser = (request as any).usuario.isAdmin as boolean;

  const { nome, email, password, isAdmin, linkWhatsApp, hotel } =
    request.body as User;

  try {
    const searchUser = await prisma.usuario.findUnique({
      where: {
        id
      }
    });

    if (!searchUser) {
      return reply.code(404).send({ error: "User not found" });
    }

    const updateData = {} as User;

    if (nome && nome != "") {
      updateData.nome = nome;
    }
    if (email && email !== searchUser.email) {
      const existEmail = await prisma.usuario.findUnique({
        where: {
          email
        }
      });

      if (existEmail) {
        return reply.code(400).send({ error: "Email already exists" });
      }

      updateData.email = email;
    }
    if (password) {
      updateData.password = await bcrypt.hash(password, 6);
    }
    if (isAdmin) {
      updateData.isAdmin = isAdmin;
    }
    if (linkWhatsApp && linkWhatsApp != "") {
      if (isAdminUser != true) {
        return reply.code(401).send({ error: "You are not Admin" });
      }
      updateData.linkWhatsApp = linkWhatsApp;
    }
    if (hotel && hotel != searchUser.hotel) {
      updateData.hotel = hotel;
    }

    const updateUser = await prisma.usuario.update({
      where: {
        id
      },
      data: updateData,
      select: {
        id: true,
        nome: true,
        email: true,
        isAdmin: true,
        createdAt: true,
        updatedAt: true,
        linkWhatsApp: true,
        hotel: true
      }
    });

    if (!updateUser) {
      return reply.code(400).send({ error: "User not updated" });
    }

    const formattedResponse = {
      ...updateUser,
      linkWhatsApp: updateUser.linkWhatsApp ? updateUser.linkWhatsApp : null,
      createdAt: moment
        .tz(updateUser.createdAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      updatedAt: moment
        .tz(updateUser.updatedAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      hotel: updateUser.hotel
    };

    return reply.code(200).send(formattedResponse);
  } catch (error) {
    reply.code(500).send({ error: "Internal server error" });
  }
}

export async function deleteUser(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as User;
  const usuarioId = (request as any).usuario.id as string;

  try {
    const isAdmin = await prisma.usuario.findUnique({
      where: {
        id: usuarioId,
        isAdmin: true
      },
      select: {
        isAdmin: true
      }
    });

    if (!isAdmin) {
      return reply.code(400).send({ error: "This User is not Admin" });
    }

    const searchUser = await prisma.usuario.findUnique({
      where: {
        id
      }
    });

    if (!searchUser) {
      return reply.code(404).send({ error: "User not found" });
    }

    const deleteUser = await prisma.usuario.delete({
      where: {
        id
      }
    });

    if (!deleteUser) {
      return reply.code(400).send({ error: "User not deleted" });
    }

    return reply.code(204).send({ message: "User deleted" });
  } catch (error: any) {
    return reply.code(500).send({ error: error.message });
  }
}

export async function listUsers(request: FastifyRequest, reply: FastifyReply) {
  try {
    const isAdmin = (request as any).usuario.isAdmin as boolean;
    const { hotel } = request.query as { hotel?: Hotel };

    if (!isAdmin) {
      return reply.code(404).send({ error: "Admin not found" });
    }

    let whereClause;

    if (!hotel || hotel === "TODOS") {
      // Se não especificar hotel ou for "TODOS", retorna todos os usuários
      whereClause = undefined;
    } else {
      // Se especificar hotel específico (HOT_BEACH_RESORT ou MABU_THERMAS),
      // inclui usuários desse hotel específico E também os que têm "TODOS"
      whereClause = {
        OR: [{ hotel: hotel as Hotel }, { hotel: "TODOS" as Hotel }]
      };
    }

    const users = await prisma.usuario.findMany({
      where: whereClause,
      select: {
        id: true,
        nome: true,
        email: true,
        isAdmin: true,
        createdAt: true,
        updatedAt: true,
        isOnline: true,
        lastOnline: true,
        linkWhatsApp: true,
        hotel: true
      },
      orderBy: {
        nome: "asc"
      }
    });

    if (users.length === 0) {
      return [];
    }

    const formattedResponse = users.map((user) => {
      return {
        ...user,
        createdAt: moment
          .tz(user.createdAt, "America/Sao_Paulo")
          .format("YYYY-MM-DD HH:mm:ss"),
        updatedAt: moment
          .tz(user.updatedAt, "America/Sao_Paulo")
          .format("YYYY-MM-DD HH:mm:ss"),
        linkWhatsApp: user.linkWhatsApp ?? null,
        isOnline: user.isOnline,
        lastOnline: user.lastOnline
          ? moment
              .tz(user.lastOnline, "America/Sao_Paulo")
              .format("YYYY-MM-DD HH:mm:ss")
          : null,
        hotel: user.hotel
      };
    });

    return reply.code(200).send(formattedResponse);
  } catch (error) {
    reply.code(500).send({ error: "Internal server error" });
  }
}

export async function getUser(request: FastifyRequest, reply: FastifyReply) {
  const usuarioId = (request as any).usuario.id as string;

  try {
    const user = await prisma.usuario.findUnique({
      where: {
        id: usuarioId
      },
      select: {
        id: true,
        nome: true,
        email: true,
        isAdmin: true,
        createdAt: true,
        updatedAt: true,
        linkWhatsApp: true,
        hotel: true
      }
    });

    if (!user) {
      return reply.code(404).send({ error: "User not found" });
    }

    const formattedResponse = {
      ...user,
      linkWhatsApp: user.linkWhatsApp ? user.linkWhatsApp : null,
      createdAt: moment
        .tz(user.createdAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      updatedAt: moment
        .tz(user.updatedAt, "America/Sao_Paulo")
        .format("YYYY-MM-DD HH:mm:ss"),
      hotel: user.hotel
    };

    return reply.code(200).send(formattedResponse);
  } catch (error) {
    reply.code(500).send({ error: "Internal server error" });
  }
}
