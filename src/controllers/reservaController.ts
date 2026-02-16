import { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma";
import moment from "moment-timezone";
import { $Enums, Hotel, Prisma } from "@prisma/client";

interface Reserva {
  rgCPF: string;
  telefone: string;
  quantidadeDeAcompanhantes: number;
  adicional?: string;
  valorAdicional?: number;
  cotacaoId: string;
  status: $Enums.StatusReserva;
  opcao: $Enums.Opcao;
  reservaAcompanhante: string[];
  checkoutUrl?: string | null;
}

interface ReservaUpdate {
  nomeUsuario?: string;
  emailUsuario?: string;
  rgCPF?: string;
  telefone?: string;
  quantidadeDeAcompanhantes?: number;
  adicional?: string;
  valorAdicional?: number;
  cotacaoId?: string | undefined;
  status?: $Enums.StatusReserva;
  opcao?: $Enums.Opcao;
  reservaAcompanhante?: string[];
  checkoutUrl?: string | null;
}

interface ReservaRequest {
  reservaId: string;
}

export async function createReserva(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const {
    rgCPF,
    telefone,
    quantidadeDeAcompanhantes,
    adicional,
    valorAdicional,
    cotacaoId,
    status,
    opcao,
    reservaAcompanhante,
    checkoutUrl
  } = request.body as Reserva;

  const usuarioId = (request as any).usuario?.id;
  const isAdmin = (request as any).usuario?.isAdmin;

  if (!usuarioId) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  const cotacao = await prisma.cotacao.findUnique({
    where: {
      id: cotacaoId
    },
    select: {
      id: true,
      usuarioId: true
    }
  });

  if (!cotacao) {
    return reply.status(400).send({ error: "Cotacao not found" });
  }

  if (cotacao.usuarioId !== usuarioId && isAdmin === false) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  if (quantidadeDeAcompanhantes !== reservaAcompanhante.length) {
    return reply.status(400).send({ error: "Invalid number of acompanhantes" });
  }

  const reserva = await prisma.reserva.create({
    data: {
      rgCPF,
      telefone,
      quantidadeDeAcompanhantes,
      adicional,
      valorAdicional,
      cotacaoId,
      status,
      opcao,
      checkoutUrl
    },
    select: {
      id: true,
      rgCPF: true,
      telefone: true,
      quantidadeDeAcompanhantes: true,
      adicional: true,
      valorAdicional: true,
      cotacaoId: true,
      status: true,
      opcao: true,
      checkoutUrl: true,
      createdAt: true
    }
  });

  if (!reserva) {
    return reply.status(400).send({ error: "Error creating reserva" });
  }

  if (quantidadeDeAcompanhantes > 0) {
    const createReservaAcompanhante =
      await prisma.reservaAcompanhante.createMany({
        data: reservaAcompanhante.map((acompanhante) => ({
          nome: acompanhante,
          reservaId: reserva.id
        }))
      });

    if (createReservaAcompanhante.count !== quantidadeDeAcompanhantes) {
      return reply
        .status(400)
        .send({ error: "Error creating reserva acompanhante" });
    }
  }

  const formattedResponse = {
    ...reserva,
    valorAdicional: reserva.valorAdicional ?? 0,
    createdAt: moment(reserva.createdAt)
      .tz("America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    reservaAcompanhante:
      reservaAcompanhante.length > 0 ? reservaAcompanhante : []
  };

  return reply.send(formattedResponse);
}

function buildSearchFilter(valor: string, usuarioId: string, hotel?: Hotel) {
  const baseSearchConditions = [
    {
      cotacao: {
        nomeUsuario: {
          contains: valor,
          mode: "insensitive" as Prisma.QueryMode
        },
        usuarioId,
        ...(hotel && hotel !== "TODOS" && { hotel: hotel as Hotel })
      }
    },
    {
      cotacao: {
        emailUsuario: {
          contains: valor,
          mode: "insensitive" as Prisma.QueryMode
        },
        usuarioId,
        ...(hotel && hotel !== "TODOS" && { hotel: hotel as Hotel })
      }
    }
  ];

  return { OR: baseSearchConditions };
}

function buildHotelFilter(usuarioId: string, hotel?: Hotel) {
  if (!hotel || hotel === "TODOS") {
    return {
      cotacao: {
        usuarioId
      }
    };
  }

  return {
    cotacao: {
      usuarioId,
      hotel: hotel as Hotel
    }
  };
}

function buildWhereClause(valor?: string, usuarioId?: string, hotel?: Hotel) {
  if (!usuarioId) return {};

  if (valor) {
    return buildSearchFilter(valor, usuarioId, hotel);
  }

  return buildHotelFilter(usuarioId, hotel);
}

function formatReservaResponse(reserva: any) {
  return {
    ...reserva,
    valorAdicional: reserva.valorAdicional ?? 0,
    createdAt: moment
      .tz(reserva.createdAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    updatedAt: moment
      .tz(reserva.updatedAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    reservaAcompanhante:
      reserva.reservaAcompanhante.length > 0
        ? reserva.reservaAcompanhante.map(
            (acompanhante: any) => acompanhante.nome
          )
        : [],
    cotacao: {
      ...reserva.cotacao,
      createdAt: moment
        .tz(reserva.cotacao.createdAt, "America/Sao_Paulo")
        .format("DD/MM/YYYY HH:mm:ss")
    }
  };
}

function buildPaginationResponse(
  total: number,
  page: number,
  pageSize: number
) {
  return {
    total,
    totalPages: Math.ceil(total / pageSize),
    currentPage: page
  };
}

export async function getReservas(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const usuarioId = (request as any).usuario.id;
  let {
    valor,
    page = 1,
    pageSize = 20,
    hotel
  } = request.query as {
    valor?: string;
    page?: number;
    pageSize?: number;
    hotel?: Hotel;
  };

  if (!usuarioId) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  const hotelFilter = hotel ?? "MABU_THERMAS";
  const whereClause = buildWhereClause(valor, usuarioId, hotelFilter);

  const reservas = await prisma.reserva.findMany({
    where: whereClause,
    select: {
      id: true,
      rgCPF: true,
      telefone: true,
      checkoutUrl: true,
      numeroReserva: true,
      quantidadeDeAcompanhantes: true,
      adicional: true,
      valorAdicional: true,
      cotacaoId: true,
      status: true,
      opcao: true,
      createdAt: true,
      updatedAt: true,
      reservaAcompanhante: {
        select: {
          nome: true
        }
      },
      cotacao: {
        select: {
          id: true,
          nomeUsuario: true,
          emailUsuario: true,
          suite: true,
          checkIn: true,
          checkOut: true,
          adultos: true,
          criancas: true,
          quantidadeDeQuartos: true,
          precoCafeDaManha: true,
          precoCafeEJantar: true,
          precoPensaoCompleta: true,
          createdAt: true,
          hotel: true
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    },
    skip: (page - 1) * pageSize,
    take: pageSize
  });

  if (reservas.length === 0) {
    return reply.status(200).send({
      reservas: [],
      pagination: buildPaginationResponse(0, 0, pageSize)
    });
  }

  const countReservas = await prisma.reserva.count({
    where: whereClause
  });

  const formattedResponse = reservas.map(formatReservaResponse);

  return reply.status(200).send({
    reservas: formattedResponse,
    pagination: buildPaginationResponse(countReservas, page, pageSize)
  });
}

export async function updateReserva(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { reservaId } = request.params as ReservaRequest;

  const {
    nomeUsuario,
    emailUsuario,
    rgCPF,
    telefone,
    quantidadeDeAcompanhantes,
    adicional,
    valorAdicional,
    cotacaoId,
    status,
    opcao,
    checkoutUrl,
    reservaAcompanhante
  } = request.body as ReservaUpdate;

  const usuarioId = (request as any).usuario?.id;
  const isAdmin = (request as any).usuario?.isAdmin;

  if (!usuarioId) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  const reserva = await prisma.reserva.findUnique({
    where: {
      id: reservaId
    },
    select: {
      id: true,
      cotacao: {
        select: {
          id: true,
          nomeUsuario: true,
          emailUsuario: true,
          usuarioId: true
        }
      },
      quantidadeDeAcompanhantes: true,
      reservaAcompanhante: {
        select: {
          nome: true
        }
      }
    }
  });

  if (!reserva) {
    return reply.status(400).send({ error: "Reserva not found" });
  }

  if (reserva.cotacao.usuarioId !== usuarioId && isAdmin === false) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  let updateData: any = {};

  if (nomeUsuario && nomeUsuario != "") {
    updateData.nomeUsuario = nomeUsuario;
  }

  if (emailUsuario && emailUsuario != "") {
    updateData.emailUsuario = emailUsuario;
  }

  let updateDataReserva: Prisma.ReservaUncheckedUpdateInput = {};

  if (rgCPF && rgCPF != "") {
    updateDataReserva.rgCPF = rgCPF;
  }

  if (telefone && telefone != "") {
    updateDataReserva.telefone = telefone;
  }

  if (quantidadeDeAcompanhantes) {
    if (reservaAcompanhante?.length != quantidadeDeAcompanhantes) {
      return reply
        .status(400)
        .send({ error: "Invalid number of acompanhantes" });
    }

    updateDataReserva.quantidadeDeAcompanhantes = quantidadeDeAcompanhantes;
  } else {
    if (reservaAcompanhante?.length != reserva.quantidadeDeAcompanhantes) {
      return reply
        .status(400)
        .send({ error: "Invalid number of acompanhantes" });
    }
  }

  if (valorAdicional && valorAdicional != null) {
    updateDataReserva.valorAdicional = valorAdicional;
  }

  if (adicional && adicional != "") {
    updateDataReserva.adicional = adicional;
  }

  if (cotacaoId !== undefined && cotacaoId !== "") {
    updateDataReserva.cotacaoId = cotacaoId;
  }

  if (status) {
    updateDataReserva.status = status;
  }

  if (opcao) {
    updateDataReserva.opcao = opcao;
  }

  if(checkoutUrl) {
    updateDataReserva.checkoutUrl = checkoutUrl;
  }

  if (reservaAcompanhante)
    if (reservaAcompanhante) {
      if (reservaAcompanhante.length !== quantidadeDeAcompanhantes) {
        return reply
          .status(400)
          .send({ error: "Invalid number of acompanhantes" });
      }

      updateDataReserva.reservaAcompanhante = {
        deleteMany: {},
        create: reservaAcompanhante.map((acompanhante) => ({
          nome: acompanhante
        }))
      };
    }

  if (nomeUsuario || emailUsuario) {
    const updateCotacao = await prisma.cotacao.update({
      where: {
        id: reserva.cotacao.id
      },
      data: updateData,
      select: {
        nomeUsuario: true,
        emailUsuario: true
      }
    });

    if (!updateCotacao) {
      return reply.status(400).send({ error: "Error updating cotacao" });
    }
  }

  const updatedReserva = await prisma.reserva.update({
    where: {
      id: reservaId
    },
    data: updateDataReserva,
    select: {
      id: true,
      rgCPF: true,
      telefone: true,
      quantidadeDeAcompanhantes: true,
      numeroReserva: true,
      checkoutUrl: true,
      adicional: true,
      valorAdicional: true,
      cotacaoId: true,
      status: true,
      opcao: true,
      createdAt: true,
      updatedAt: true,
      reservaAcompanhante: {
        select: {
          nome: true
        }
      }
    }
  });

  if (!updatedReserva) {
    return reply.status(400).send({ error: "Error updating reserva" });
  }

  const formattedResponse = {
    nomeUsuario: updateData.nomeUsuario
      ? updateData.nomeUsuario
      : reserva.cotacao.nomeUsuario,
    emailUsuario: updateData.emailUsuario
      ? updateData.emailUsuario
      : reserva.cotacao.emailUsuario,
    ...updatedReserva,
    valorAdicional: updatedReserva.valorAdicional ?? 0,
    numeroReserva: updatedReserva.numeroReserva,
    createdAt: moment
      .tz(updatedReserva.createdAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    updatedAt: moment
      .tz(updatedReserva.updatedAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    reservaAcompanhante:
      updatedReserva.reservaAcompanhante.length > 0
        ? updatedReserva.reservaAcompanhante.map(
            (acompanhante) => acompanhante.nome
          )
        : []
  };

  return reply.status(200).send(formattedResponse);
}

export async function updateStatus(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { reservaId } = request.params as ReservaRequest;

  const { status } = request.body as { status: $Enums.StatusReserva };

  const usuarioId = (request as any).usuario?.id;
  const isAdmin = (request as any).usuario?.isAdmin;

  if (!usuarioId) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  const reserva = await prisma.reserva.findUnique({
    where: {
      id: reservaId
    },
    select: {
      id: true,
      cotacao: {
        select: {
          usuarioId: true
        }
      }
    }
  });

  if (!reserva) {
    return reply.status(400).send({ error: "Reserva not found" });
  }

  if (reserva.cotacao.usuarioId !== usuarioId && isAdmin === false) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  const updatedReserva = await prisma.reserva.update({
    where: {
      id: reservaId
    },
    data: {
      status
    },
    select: {
      id: true,
      rgCPF: true,
      telefone: true,
      quantidadeDeAcompanhantes: true,
      numeroReserva: true,
      adicional: true,
      valorAdicional: true,
      cotacaoId: true,
      status: true,
      opcao: true,
      createdAt: true,
      updatedAt: true,
      reservaAcompanhante: {
        select: {
          nome: true
        }
      }
    }
  });

  if (!updatedReserva) {
    return reply.status(400).send({ error: "Error updating reserva" });
  }

  const formattedResponse = {
    ...updatedReserva,
    numeroReserva: updatedReserva.numeroReserva,
    valorAdicional: updatedReserva.valorAdicional ?? 0,
    createdAt: moment
      .tz(updatedReserva.createdAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    updatedAt: moment
      .tz(updatedReserva.updatedAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    reservaAcompanhante:
      updatedReserva.reservaAcompanhante.length > 0
        ? updatedReserva.reservaAcompanhante.map(
            (acompanhante) => acompanhante.nome
          )
        : []
  };

  return reply.send(formattedResponse);
}

export async function deleteReserva(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { reservaId } = request.params as ReservaRequest;

  const usuarioId = (request as any).usuario?.id;
  const isAdmin = (request as any).usuario?.isAdmin;

  if (!usuarioId) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  const reserva = await prisma.reserva.findUnique({
    where: {
      id: reservaId
    },
    select: {
      id: true,
      reservaAcompanhante: true,
      cotacao: {
        select: {
          usuarioId: true
        }
      }
    }
  });

  if (!reserva) {
    return reply.status(400).send({ error: "Reserva not found" });
  }

  if (reserva.cotacao.usuarioId !== usuarioId && isAdmin === false) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  if (reserva.reservaAcompanhante.length > 0) {
    await prisma.reservaAcompanhante.deleteMany({
      where: {
        reservaId
      }
    });
  }

  const deletedReserva = await prisma.reserva.delete({
    where: {
      id: reservaId
    }
  });

  if (!deletedReserva) {
    return reply.status(400).send({ error: "Error deleting reserva" });
  }

  return reply.status(204).send({ message: "Reserva deleted" });
}
