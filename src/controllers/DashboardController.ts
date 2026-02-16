import { FastifyReply, FastifyRequest } from "fastify";
import moment from "moment-timezone";
import { prisma } from "../lib/prisma";
import { Hotel } from "@prisma/client";

export async function getInfoDashboard(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const usuarioId = (request as any).usuario.id;
  const {
    dataInicial,
    dataFinal,
    status: statusFiltro,
    hotel
  } = request.query as {
    dataInicial?: string;
    dataFinal?: string;
    status?: "TODOS" | "PENDENTE" | "CONFIRMADA" | "CANCELADA";
    hotel?: Hotel;
  };

  const dataInicialAjustada = dataInicial
    ? moment.tz(dataInicial, "America/Sao_Paulo").startOf("day").utc().toDate()
    : undefined;

  const dataFinalAjustada = dataFinal
    ? moment.tz(dataFinal, "America/Sao_Paulo").endOf("day").utc().toDate()
    : undefined;

  let whereClause;
  if (hotel && hotel !== "TODOS") {
    whereClause = {
      hotel: hotel as Hotel
    };
  }

  const cotacoes = await prisma.cotacao.findMany({
    where: {
      usuarioId,
      createdAt: {
        gte: dataInicialAjustada,
        lte: dataFinalAjustada
      },
      ...whereClause
    },
    select: {
      id: true,
      createdAt: true,
      Reserva: {
        select: {
          id: true,
          status: true,
          createdAt: true
        }
      }
    }
  });

  if (cotacoes.length === 0) {
    return reply.status(200).send({
      qtdCotacoes: 0,
      qtdReservas: 0,
      reservasPendentes: 0,
      reservasConfirmadas: 0,
      reservasCanceladas: 0,
      dadosGrafico: [],
      totaisGrafico: { totalCotacoes: 0, totalReservas: 0 }
    });
  }

  const statusCount = {
    PENDENTE: 0,
    CONFIRMADA: 0,
    CANCELADA: 0
  };

  const dadosPorDia = new Map<string, { cotacoes: number; reservas: number }>();

  cotacoes.forEach((cotacao) => {
    const dia = moment
      .utc(cotacao.createdAt)
      .tz("America/Sao_Paulo")
      .format("DD/MM/YYYY");

    const reservasFiltradas =
      statusFiltro === "TODOS"
        ? cotacao.Reserva
        : cotacao.Reserva.filter((r) => r.status === statusFiltro);

    if (!dadosPorDia.has(dia)) {
      dadosPorDia.set(dia, { cotacoes: 0, reservas: 0 });
    }

    const dadoDia = dadosPorDia.get(dia)!;
    if (statusFiltro === "TODOS" || reservasFiltradas.length > 0) {
      dadoDia.cotacoes++;
    }
    dadoDia.reservas += reservasFiltradas.length;

    cotacao.Reserva.forEach((reserva) => {
      statusCount[reserva.status]++;
    });
  });

  const dadosGrafico = Array.from(dadosPorDia.entries())
    .map(([data, valores]) => ({
      data,
      ...valores
    }))
    .sort((a, b) =>
      moment(a.data, "DD/MM/YYYY").diff(moment(b.data, "DD/MM/YYYY"))
    );

  const totaisGrafico = dadosGrafico.reduce(
    (acc, dia) => ({
      totalCotacoes: acc.totalCotacoes + dia.cotacoes,
      totalReservas: acc.totalReservas + dia.reservas
    }),
    { totalCotacoes: 0, totalReservas: 0 }
  );

  const totalReservas =
    statusFiltro === "TODOS"
      ? cotacoes.reduce((acc, cotacao) => acc + cotacao.Reserva.length, 0)
      : cotacoes.reduce(
          (acc, cotacao) =>
            acc +
            cotacao.Reserva.filter((r) => r.status === statusFiltro).length,
          0
        );

  return reply.status(200).send({
    qtdCotacoes:
      statusFiltro === "TODOS"
        ? cotacoes.length
        : dadosGrafico.reduce((acc, dia) => acc + dia.cotacoes, 0),
    qtdReservas: totalReservas,
    reservasPendentes: statusFiltro === "TODOS" ? statusCount.PENDENTE : 0,
    reservasConfirmadas: statusFiltro === "TODOS" ? statusCount.CONFIRMADA : 0,
    reservasCanceladas: statusFiltro === "TODOS" ? statusCount.CANCELADA : 0,
    dadosGrafico,
    totaisGrafico
  });
}

export async function getInfoDashboardByAdmin(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { usuarioId } = request.params as { usuarioId: string };
  const isAdmin = (request as any).usuario.isAdmin;
  const {
    dataInicial,
    dataFinal,
    status: statusFiltro,
    hotel
  } = request.query as {
    dataInicial?: string;
    dataFinal?: string;
    status?: "TODOS" | "PENDENTE" | "CONFIRMADA" | "CANCELADA";
    hotel?: Hotel;
  };

  if (isAdmin === false) {
    return reply.status(403).send({ error: "Unauthorized" });
  }

  const dataInicialAjustada = dataInicial
    ? moment.tz(dataInicial, "America/Sao_Paulo").startOf("day").utc().toDate()
    : undefined;

  const dataFinalAjustada = dataFinal
    ? moment.tz(dataFinal, "America/Sao_Paulo").endOf("day").utc().toDate()
    : undefined;

  let whereClause;
  if (hotel && hotel !== "TODOS") {
    whereClause = {
      hotel: hotel as Hotel
    };
  }

  const cotacoes = await prisma.cotacao.findMany({
    where: {
      usuarioId,
      createdAt: {
        gte: dataInicialAjustada,
        lte: dataFinalAjustada
      },
      ...whereClause
    },
    select: {
      id: true,
      createdAt: true,
      Reserva: {
        select: {
          id: true,
          status: true,
          createdAt: true
        }
      }
    }
  });

  if (cotacoes.length === 0) {
    return reply.status(200).send({
      qtdCotacoes: 0,
      qtdReservas: 0,
      reservasPendentes: 0,
      reservasConfirmadas: 0,
      reservasCanceladas: 0,
      dadosGrafico: [],
      totaisGrafico: { totalCotacoes: 0, totalReservas: 0 }
    });
  }

  const statusCount = {
    PENDENTE: 0,
    CONFIRMADA: 0,
    CANCELADA: 0
  };

  const dadosPorDia = new Map<string, { cotacoes: number; reservas: number }>();

  cotacoes.forEach((cotacao) => {
    const dia = moment
      .utc(cotacao.createdAt)
      .tz("America/Sao_Paulo")
      .format("DD/MM/YYYY");

    const reservasFiltradas =
      statusFiltro === "TODOS"
        ? cotacao.Reserva
        : cotacao.Reserva.filter((r) => r.status === statusFiltro);

    if (!dadosPorDia.has(dia)) {
      dadosPorDia.set(dia, { cotacoes: 0, reservas: 0 });
    }

    const dadoDia = dadosPorDia.get(dia)!;
    if (statusFiltro === "TODOS" || reservasFiltradas.length > 0) {
      dadoDia.cotacoes++;
    }
    dadoDia.reservas += reservasFiltradas.length;

    cotacao.Reserva.forEach((reserva) => {
      statusCount[reserva.status]++;
    });
  });

  const dadosGrafico = Array.from(dadosPorDia.entries())
    .map(([data, valores]) => ({
      data,
      ...valores
    }))
    .sort((a, b) =>
      moment(a.data, "DD/MM/YYYY").diff(moment(b.data, "DD/MM/YYYY"))
    );

  const totaisGrafico = dadosGrafico.reduce(
    (acc, dia) => ({
      totalCotacoes: acc.totalCotacoes + dia.cotacoes,
      totalReservas: acc.totalReservas + dia.reservas
    }),
    { totalCotacoes: 0, totalReservas: 0 }
  );

  const totalReservas =
    statusFiltro === "TODOS"
      ? cotacoes.reduce((acc, cotacao) => acc + cotacao.Reserva.length, 0)
      : cotacoes.reduce(
          (acc, cotacao) =>
            acc +
            cotacao.Reserva.filter((r) => r.status === statusFiltro).length,
          0
        );

  const response = {
    qtdCotacoes:
      statusFiltro === "TODOS"
        ? cotacoes.length
        : dadosGrafico.reduce((acc, dia) => acc + dia.cotacoes, 0),
    qtdReservas: totalReservas,
    reservasPendentes: statusFiltro === "TODOS" ? statusCount.PENDENTE : 0,
    reservasConfirmadas: statusFiltro === "TODOS" ? statusCount.CONFIRMADA : 0,
    reservasCanceladas: statusFiltro === "TODOS" ? statusCount.CANCELADA : 0,
    dadosGrafico,
    totaisGrafico
  };

  return reply.status(200).send(response);
}

export async function getUsersForDashboardAdmin(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const isAdmin = (request as any).usuario.isAdmin;

  const { valor, hotel } = request.query as { valor?: string; hotel?: Hotel };

  if (isAdmin === false) {
    return reply.status(403).send({ error: "Unauthorized" });
  }

  let whereClause;
  if (hotel && hotel !== "TODOS") {
    whereClause = {
      hotel: hotel as Hotel
    };
  }

  const users = await prisma.usuario.findMany({
    where: valor
      ? {
          OR: [
            {
              nome: {
                contains: valor,
                mode: "insensitive"
              },
              ...whereClause
            },
            {
              email: {
                contains: valor,
                mode: "insensitive"
              },
              ...whereClause
            }
          ]
        }
      : {
          ...whereClause
        },
    select: {
      id: true,
      nome: true,
      email: true
    },
    orderBy: {
      nome: "asc"
    }
  });

  if (users.length === 0) {
    return [];
  }

  return reply.code(200).send(users);
}
