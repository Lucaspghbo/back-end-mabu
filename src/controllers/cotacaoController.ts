import { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma";
import moment from "moment-timezone";
import { Hotel, Prisma } from "@prisma/client";

interface Cotacao {
  id?: string;
  nomeUsuario: string;
  emailUsuario: string;
  suite?: string;
  checkIn: string;
  checkOut: string;
  porcentagemDesconto: number;
  adultos: number;
  criancas: number;
  quantidadeDeQuartos: number;
  precoCafeDaManha: number;
  precoCafeEJantar: number;
  precoPensaoCompleta: number;
  usuarioId: string;
  cotacaoCriancasInfoIdade?: number[];
  hotel?: Hotel;
}

export async function createCotacao(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const {
    nomeUsuario,
    emailUsuario,
    suite,
    porcentagemDesconto,
    checkIn,
    checkOut,
    adultos,
    criancas,
    quantidadeDeQuartos,
    precoCafeDaManha,
    precoCafeEJantar,
    precoPensaoCompleta,
    cotacaoCriancasInfoIdade = [],
    hotel
  } = request.body as Cotacao;

  const usuarioId = (request as any).usuario.id;

  try {
    if (criancas !== cotacaoCriancasInfoIdade.length) {
      return reply.code(400).send({
        error:
          "Quantidade de crianças informadas não confere com a quantidade de crianças presentes"
      });
    }

    const cotacaoData: any = {
      nomeUsuario,
      emailUsuario,
      suite,
      checkIn: checkIn,
      checkOut: checkOut,
      porcentagemDesconto,
      adultos,
      criancas,
      quantidadeDeQuartos,
      precoCafeDaManha,
      precoCafeEJantar,
      precoPensaoCompleta,
      usuarioId,
      hotel
    };

    if (cotacaoCriancasInfoIdade.length > 0) {
      cotacaoData.cotacaoCriancasInfoIdade = {
        create: cotacaoCriancasInfoIdade.map((idade) => ({
          idade
        }))
      };
    }

    const cotacao = await prisma.cotacao.create({
      data: cotacaoData,
      select: {
        id: true,
        nomeUsuario: true,
        emailUsuario: true,
        suite: true,
        checkIn: true,
        checkOut: true,
        porcentagemDesconto: true,
        adultos: true,
        criancas: true,
        quantidadeDeQuartos: true,
        precoCafeDaManha: true,
        precoCafeEJantar: true,
        precoPensaoCompleta: true,
        usuarioId: true,
        hotel: true,
        cotacaoCriancasInfoIdade: {
          select: {
            idade: true
          }
        }
      }
    });

    const formattedResponse = {
      ...cotacao,
      cotacaoCriancasInfoIdade:
        cotacao.cotacaoCriancasInfoIdade.map((idade) => idade.idade) ?? []
    };

    return reply.code(200).send(formattedResponse);
  } catch (error: any) {
    console.log(error);
    return reply.code(500).send({ error: "Internal server error" });
  }
}

export async function updateCotacao(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const usuarioId = (request as any).usuario.id;
  const isAdmin = (request as any).usuario.isAdmin;

  if (!usuarioId) {
    return reply.code(401).send({ error: "Unauthorized" });
  }

  const { id } = request.params as Cotacao;

  if (!id) {
    return reply.code(400).send({ error: "Cotacao ID not provided" });
  }

  const {
    nomeUsuario,
    emailUsuario,
    suite,
    checkIn,
    checkOut,
    adultos,
    porcentagemDesconto,
    criancas,
    quantidadeDeQuartos,
    precoCafeDaManha,
    precoCafeEJantar,
    precoPensaoCompleta,
    cotacaoCriancasInfoIdade = [],
    hotel
  } = request.body as Cotacao;

  const findCotacao = await prisma.cotacao.findFirst({
    where: {
      id
    },
    select: {
      id: true,
      usuarioId: true,
      cotacaoCriancasInfoIdade: true
    }
  });

  if (!findCotacao) {
    return reply.code(404).send({ error: "Cotacao not found" });
  }

  if (findCotacao.usuarioId !== usuarioId && isAdmin == false) {
    return reply.code(401).send({ error: "Unauthorized" });
  }

  if (criancas && criancas > 0 && cotacaoCriancasInfoIdade.length === 0) {
    return reply.code(400).send({
      error: "Crianças presentes, mas não foram informadas as idades"
    });
  }

  if (criancas === 0 && cotacaoCriancasInfoIdade.length > 0) {
    return reply.code(400).send({
      error: "Não há crianças presentes, mas foram informadas idades"
    });
  }

  if (criancas !== cotacaoCriancasInfoIdade.length) {
    return reply.code(400).send({
      error:
        "Quantidade de crianças informadas não confere com a quantidade de crianças presentes"
    });
  }

  let updateData: Prisma.CotacaoUncheckedUpdateInput = {};

  if (nomeUsuario && nomeUsuario !== "") {
    updateData.nomeUsuario = nomeUsuario;
  }

  if (emailUsuario && emailUsuario !== "") {
    updateData.emailUsuario = emailUsuario;
  }

  if (suite !== undefined) {
    updateData.suite = suite;
  }

  if (checkIn && checkIn !== "") {
    updateData.checkIn = checkIn;
  }

  if (checkOut && checkOut !== "") {
    updateData.checkOut = checkOut;
  }

  if (porcentagemDesconto) {
    updateData.porcentagemDesconto = porcentagemDesconto;
  }

  if (adultos) {
    updateData.adultos = adultos;
  }

  if (criancas) {
    updateData.criancas = criancas;
  }

  if (quantidadeDeQuartos) {
    updateData.quantidadeDeQuartos = quantidadeDeQuartos;
  }

  if (precoCafeDaManha) {
    updateData.precoCafeDaManha = precoCafeDaManha;
  }

  if (precoCafeEJantar) {
    updateData.precoCafeEJantar = precoCafeEJantar;
  }

  if (precoPensaoCompleta) {
    updateData.precoPensaoCompleta = precoPensaoCompleta;
  }

  if (hotel) {
    updateData.hotel = hotel;
  }

  if (cotacaoCriancasInfoIdade.length > 0) {
    const searchAll = await prisma.cotacaoCriancasInfoIdade.findMany({
      where: {
        cotacaoId: id
      },
      select: {
        id: true,
        idade: true
      }
    });

    if (searchAll.length === 0) {
      await prisma.cotacaoCriancasInfoIdade.createMany({
        data: cotacaoCriancasInfoIdade.map((idade) => ({
          idade,
          cotacaoId: id
        }))
      });
    } else {
      await prisma.$transaction([
        prisma.cotacaoCriancasInfoIdade.deleteMany({
          where: {
            cotacaoId: id
          }
        }),
        prisma.cotacaoCriancasInfoIdade.createMany({
          data: cotacaoCriancasInfoIdade.map((idade) => ({
            idade,
            cotacaoId: id
          }))
        })
      ]);
    }
  }

  const updateDataPrisma = await prisma.cotacao.update({
    where: {
      id
    },
    data: updateData,
    select: {
      id: true,
      nomeUsuario: true,
      emailUsuario: true,
      suite: true,
      checkIn: true,
      checkOut: true,
      porcentagemDesconto: true,
      adultos: true,
      criancas: true,
      quantidadeDeQuartos: true,
      precoCafeDaManha: true,
      precoCafeEJantar: true,
      precoPensaoCompleta: true,
      usuarioId: true,
      createdAt: true,
      hotel: true,
      cotacaoCriancasInfoIdade: {
        select: {
          idade: true
        }
      }
    }
  });

  if (!updateDataPrisma) {
    return reply.code(400).send({ error: "Error updating cotacao" });
  }

  const formattedResponse = {
    ...updateDataPrisma,
    createdAt: moment
      .tz(updateDataPrisma.createdAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    cotacaoCriancasInfoIdade:
      updateDataPrisma.cotacaoCriancasInfoIdade.map((idade) => idade.idade) ??
      []
  };

  return reply.code(200).send(formattedResponse);
}

export async function deleteCotacao(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const usuarioId = (request as any).usuario.id;
  const isAdmin = (request as any).usuario.isAdmin;

  if (!usuarioId) {
    return reply.code(401).send({ error: "Unauthorized" });
  }

  const { id } = request.params as Cotacao;

  if (!id) {
    return reply.code(400).send({ error: "Cotacao ID not provided" });
  }

  const findCotacao = await prisma.cotacao.findFirst({
    where: {
      id
    },
    select: {
      usuarioId: true,
      cotacaoCriancasInfoIdade: true,
      Reserva: {
        select: {
          id: true,
          reservaAcompanhante: {
            select: {
              id: true
            }
          }
        }
      }
    }
  });

  if (!findCotacao) {
    return reply.code(404).send({ error: "Cotacao not found" });
  }

  if (findCotacao.usuarioId !== usuarioId && isAdmin == false) {
    return reply.code(401).send({ error: "Unauthorized" });
  }

  if (
    findCotacao.Reserva.some(
      (reserva) => reserva.reservaAcompanhante.length > 0
    )
  ) {
    await prisma.reservaAcompanhante.deleteMany({
      where: {
        reservaId: {
          in: findCotacao.Reserva.map((reserva) => reserva.id)
        }
      }
    });
  }

  if (findCotacao.Reserva.length > 0) {
    await prisma.reserva.deleteMany({
      where: {
        id: {
          in: findCotacao.Reserva.map((reserva) => reserva.id)
        }
      }
    });
  }

  if (findCotacao.cotacaoCriancasInfoIdade.length > 0) {
    await prisma.cotacaoCriancasInfoIdade.deleteMany({
      where: {
        cotacaoId: id
      }
    });
  }

  await prisma.cotacao.delete({
    where: {
      id
    }
  });

  return reply.code(204).send({ message: "Cotacao deleted" });
}

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;

function validatePaginationParams(page?: number, pageSize?: number) {
  return {
    page: page || DEFAULT_PAGE,
    pageSize: pageSize || DEFAULT_PAGE_SIZE
  };
}

function buildSearchFilters(usuarioId: string, valor?: string, hotel?: Hotel) {
  const hotelFilter = hotel ?? "MABU_THERMAS";
  const baseFilter = { usuarioId, hotel: hotelFilter };

  if (!valor) {
    return baseFilter;
  }

  return {
    OR: [
      {
        nomeUsuario: {
          contains: valor,
          mode: "insensitive" as const
        },
        ...baseFilter
      },
      {
        emailUsuario: {
          contains: valor,
          mode: "insensitive" as const
        },
        ...baseFilter
      }
    ]
  };
}

function formatCotacao(cotacao: any) {
  return {
    ...cotacao,
    createdAt: moment
      .tz(cotacao.createdAt, "America/Sao_Paulo")
      .format("DD/MM/YYYY HH:mm:ss"),
    cotacaoCriancasInfoIdade:
      cotacao.cotacaoCriancasInfoIdade.map((idade: any) => idade.idade) ?? []
  };
}

function createEmptyPaginationResponse() {
  return {
    cotacoes: [],
    pagination: {
      total: 0,
      totalPages: 0,
      currentPage: 0
    }
  };
}

function calculatePaginationMetadata(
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

// Função principal refatorada
export async function getAllCotacoesOfUser(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { valor, page, pageSize, hotel } = request.query as {
    valor?: string;
    page?: number;
    pageSize?: number;
    hotel?: Hotel;
  };

  const { page: validatedPage, pageSize: validatedPageSize } =
    validatePaginationParams(page, pageSize);

  const usuarioId = (request as any).usuario.id;
  const whereClause = buildSearchFilters(usuarioId, valor, hotel);

  const cotacoes = await prisma.cotacao.findMany({
    where: whereClause,
    select: {
      id: true,
      nomeUsuario: true,
      emailUsuario: true,
      suite: true,
      checkIn: true,
      checkOut: true,
      porcentagemDesconto: true,
      adultos: true,
      criancas: true,
      quantidadeDeQuartos: true,
      precoCafeDaManha: true,
      precoCafeEJantar: true,
      precoPensaoCompleta: true,
      usuarioId: true,
      hotel: true,
      cotacaoCriancasInfoIdade: {
        select: {
          idade: true
        }
      },
      createdAt: true
    },
    orderBy: {
      createdAt: "desc"
    },
    skip: (validatedPage - 1) * validatedPageSize,
    take: validatedPageSize
  });

  if (cotacoes.length === 0) {
    return reply.code(200).send(createEmptyPaginationResponse());
  }

  const total = await prisma.cotacao.count({
    where: whereClause
  });

  const paginationMetadata = calculatePaginationMetadata(
    total,
    validatedPage,
    validatedPageSize
  );

  const formattedCotacoes = cotacoes.map(formatCotacao);

  return reply.code(200).send({
    cotacoes: formattedCotacoes,
    pagination: paginationMetadata
  });
}
