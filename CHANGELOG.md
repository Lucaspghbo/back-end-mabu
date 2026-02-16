# 📋 CHANGELOG - Alterações Implementadas

## 🗓️ Data: Janeiro 2025

### 📄 Resumo das Alterações

Este documento detalha todas as modificações realizadas no sistema de cotações Mabu/Hot Beach, incluindo melhorias visuais, novas funcionalidades e correções.

---

## 🏨 SISTEMA MULTI-HOTEL - Parâmetro `hotel` nas Rotas

### 📋 **Enum Hotel**

```typescript
enum Hotel {
  MABU_THERMAS = "MABU_THERMAS",
  HOT_BEACH_RESORT = "HOT_BEACH_RESORT"
}
```

### 🔹 **1. COTAÇÃO ROUTES (`/cotacao`)**

| Método | Endpoint       | Parâmetro `hotel` | Localização | Default        | Obrigatório |
| ------ | -------------- | ----------------- | ----------- | -------------- | ----------- |
| POST   | `/cotacao`     | ✅                | Body        | `MABU_THERMAS` | ❌          |
| GET    | `/cotacoes`    | ✅                | Query       | `MABU_THERMAS` | ❌          |
| PUT    | `/cotacao/:id` | ✅                | Body        | -              | ❌          |
| DELETE | `/cotacao/:id` | ❌                | -           | -              | -           |

**Exemplo de uso:**

```bash
# Criar cotação para Hot Beach
POST /cotacao
{
  "hotel": "HOT_BEACH_RESORT",
  "nomeUsuario": "João Silva",
  // ... outros campos
}

# Buscar cotações do Mabu (usa default)
GET /cotacoes

# Buscar cotações do Hot Beach
GET /cotacoes?hotel=HOT_BEACH_RESORT
```

### 🔹 **2. EMAIL CONFIG ROUTES (`/emailConfig`)**

| Método | Endpoint       | Parâmetro `hotel` | Localização | Default | Obrigatório |
| ------ | -------------- | ----------------- | ----------- | ------- | ----------- |
| POST   | `/emailConfig` | ✅                | Body        | -       | ✅          |
| GET    | `/emailConfig` | ❌                | -           | -       | -           |

**Exemplo de uso:**

```bash
# Configurar email para cada hotel
POST /emailConfig
{
  "hotel": "MABU_THERMAS",
  "nome": "Mabu Thermas",
  "email": "mabu@hotel.com",
  // ... outros campos
}
```

### 🔹 **3. ENVIO PDF ROUTES (`/enviarPDF`)**

| Método | Endpoint                        | Parâmetro `hotel` | Localização | Default        | Obrigatório |
| ------ | ------------------------------- | ----------------- | ----------- | -------------- | ----------- |
| POST   | `/enviarPDF/confirmacaoReserva` | ✅                | Body        | `MABU_THERMAS` | ❌          |
| POST   | `/enviarPDF/cotacao`            | ✅                | Body        | `MABU_THERMAS` | ❌          |
| POST   | `/enviarPDF/reserva/:reservaId` | ✅                | Body        | `MABU_THERMAS` | ❌          |

**Exemplo de uso:**

```bash
# Enviar PDF com template do Hot Beach
POST /enviarPDF/cotacao
Content-Type: multipart/form-data

hotel: "HOT_BEACH_RESORT"
email: "cliente@email.com"
title: "Cotação Hot Beach"
file: [arquivo.pdf]
```

### 🔹 **4. DASHBOARD ROUTES (`/dashboard`)**

| Método | Endpoint                              | Parâmetro `hotel` | Localização | Default        | Obrigatório |
| ------ | ------------------------------------- | ----------------- | ----------- | -------------- | ----------- |
| GET    | `/userDashboard`                      | ✅                | Query       | `MABU_THERMAS` | ❌          |
| GET    | `/dashboard/admin/getUsers`           | ✅                | Query       | `MABU_THERMAS` | ❌          |
| GET    | `/dashboard/admin/getUser/:usuarioId` | ✅                | Query       | `MABU_THERMAS` | ❌          |

**Exemplo de uso:**

```bash
# Dashboard do usuário para Hot Beach
GET /userDashboard?hotel=HOT_BEACH_RESORT&dataInicial=2025-01-01

# Dashboard admin para Mabu (usa default)
GET /dashboard/admin/getUsers?page=1&pageSize=20
```

### 🔹 **5. RESERVA ROUTES (`/reserva`)**

| Método | Endpoint                           | Parâmetro `hotel` | Localização | Default        | Obrigatório |
| ------ | ---------------------------------- | ----------------- | ----------- | -------------- | ----------- |
| POST   | `/reserva`                         | ❌                | -           | -              | -           |
| GET    | `/reservas`                        | ✅                | Query       | `MABU_THERMAS` | ❌          |
| PUT    | `/reserva/:reservaId`              | ❌                | -           | -              | -           |
| PUT    | `/reserva/:reservaId/updateStatus` | ❌                | -           | -              | -           |

**Exemplo de uso:**

```bash
# Buscar reservas do Hot Beach
GET /reservas?hotel=HOT_BEACH_RESORT&page=1

# Criar reserva (hotel vem da cotação associada)
POST /reserva
{
  "cotacaoId": "cuid123...",
  "rgCPF": "123.456.789-00",
  // ... outros campos
}
```

### 🔹 **6. USER ROUTES (`/user`)**

| Método | Endpoint           | Parâmetro `hotel` | Localização | Default        | Obrigatório |
| ------ | ------------------ | ----------------- | ----------- | -------------- | ----------- |
| POST   | `/user`            | ✅                | Body        | `MABU_THERMAS` | ❌          |
| GET    | `/users`           | ✅                | Query       | `MABU_THERMAS` | ❌          |
| POST   | `/dados-pagamento` | ✅                | Body        | -              | ✅          |
| GET    | `/dados-pagamento` | ❌                | -           | -              | -           |

**Exemplo de uso:**

```bash
# Criar usuário para Hot Beach
POST /user
{
  "hotel": "HOT_BEACH_RESORT",
  "nome": "João Silva",
  "email": "joao@email.com",
  // ... outros campos
}

# Listar usuários do Mabu
GET /users?hotel=MABU_THERMAS

# Configurar dados de pagamento
POST /dados-pagamento
{
  "hotel": "HOT_BEACH_RESORT",
  "pix": "hotbeach@pix.com",
  "nome_setor_financeiro": "Hot Beach Parques & Resorts"
}
```

---

## 🎯 **COMPORTAMENTO DO SISTEMA MULTI-HOTEL**

### 📌 **Regras de Negócio:**

1. **Default Padrão**: Quando não especificado, `hotel` assume `MABU_THERMAS`
2. **Filtros Automáticos**: Todas as consultas filtram por hotel automaticamente
3. **Templates Específicos**: E-mails usam templates diferentes por hotel
4. **Dados Separados**: Cada hotel tem seus próprios dados de pagamento
5. **Usuários por Hotel**: Usuários são associados a um hotel específico

### 📌 **Templates de E-mail por Hotel:**

| Hotel              | Template Confirmação          | Template Cotação                     | Características            |
| ------------------ | ----------------------------- | ------------------------------------ | -------------------------- |
| `MABU_THERMAS`     | Template com header Mabu      | `apresentacao.html`                  | Cores azuis, tema termal   |
| `HOT_BEACH_RESORT` | Template com header Hot Beach | `apresentacao_HOT_BEACH_RESORT.html` | Cores vibrantes, tema park |

### 📌 **Dados de Pagamento por Hotel:**

```bash
# Mabu Thermas
{
  "hotel": "MABU_THERMAS",
  "pix": "hoteismabuthermas@centraldereservahoteis.com",
  "nome_setor_financeiro": "HOTEIS E RESORT THERMAS LTDA"
}

# Hot Beach Resort
{
  "hotel": "HOT_BEACH_RESORT",
  "pix": "hotbeach@pagamentos.com",
  "nome_setor_financeiro": "Hot Beach Parques & Resorts"
}
```

---

#### ✅ **FUNCIONALIDADES IMPLEMENTADAS:**

#### 🔹 **Rota POST /dados-pagamento - Criar/Atualizar (Upsert)**

**Descrição:** Permite ao admin criar ou atualizar dados de pagamento para cada hotel

**Endpoint:** `POST /dados-pagamento`

**Autenticação:** Token + Usuário Admin

**Body da Requisição:**

```json
{
  "pix": "email@hotel.com",
  "nome_setor_financeiro": "NOME DA EMPRESA LTDA",
  "hotel": "MABU_THERMAS" // ou "HOT_BEACH_RESORT"
}
```

**Resposta de Sucesso:**

```json
{
  "id": "cuid123...",
  "pix": "email@hotel.com",
  "nome_setor_financeiro": "NOME DA EMPRESA LTDA",
  "hotel": "MABU_THERMAS",
  "createdAt": "01/01/2025 10:30:00",
  "updatedAt": "01/01/2025 10:30:00"
}
```

#### 🔹 **1.2 Rota GET /dados-pagamento - Buscar Todos**

**Descrição:** Lista todos os dados de pagamento cadastrados

**Endpoint:** `GET /dados-pagamento`

**Autenticação:** Token + Usuário Admin

**Resposta:**

```json
[
  {
    "id": "cuid123...",
    "pix": "mabu@email.com",
    "nome_setor_financeiro": "HOTEIS E RESORT THERMAS LTDA",
    "hotel": "MABU_THERMAS",
    "createdAt": "01/01/2025 10:30:00",
    "updatedAt": "01/01/2025 10:30:00"
  },
  {
    "id": "cuid456...",
    "pix": "hotbeach@email.com",
    "nome_setor_financeiro": "Hot Beach Parques & Resorts",
    "hotel": "HOT_BEACH_RESORT",
    "createdAt": "01/01/2025 11:45:00",
    "updatedAt": "01/01/2025 11:45:00"
  }
]
```

---

## 🚀 COMO OPERAR AS NOVAS FUNCIONALIDADES

### 🔹 **Para Administradores - Gerenciar Dados de Pagamento**

#### **Passo 1: Autenticação**

1. Faça login no sistema
2. Certifique-se que o usuário tenha permissões de administrador
3. Use o token retornado no header `Authorization: Bearer [TOKEN]`

#### **Passo 2: Cadastrar Dados do Mabu Thermas**

```bash
POST /dados-pagamento
Content-Type: application/json
Authorization: Bearer [SEU_TOKEN]

{
  "pix": "hoteismabuthermas@centraldereservahoteis.com",
  "nome_setor_financeiro": "HOTEIS E RESORT THERMAS LTDA",
  "hotel": "MABU_THERMAS"
}
```

#### **Passo 3: Cadastrar Dados do Hot Beach Resort**

```bash
POST /dados-pagamento
Content-Type: application/json
Authorization: Bearer [SEU_TOKEN]

{
  "pix": "hotbeach@pagamentos.com",
  "nome_setor_financeiro": "Hot Beach Parques & Resorts",
  "hotel": "HOT_BEACH_RESORT"
}
```

#### **Passo 4: Visualizar Todos os Dados**

```bash
GET /dados-pagamento
Authorization: Bearer [SEU_TOKEN]
```

### 🔹 **Para Desenvolvedores - Integração com Sistema de E-mail**

#### **Funcionamento Automático:**

O sistema de envio de e-mails agora busca automaticamente os dados corretos:

1. **Ao enviar e-mail para reserva do Mabu:**

   - Sistema busca dados onde `hotel = "MABU_THERMAS"`
   - Usa PIX e nome do setor financeiro específicos

2. **Ao enviar e-mail para reserva do Hot Beach:**
   - Sistema busca dados onde `hotel = "HOT_BEACH_RESORT"`
   - Usa PIX e nome do setor financeiro específicos

## 📝 RESUMO DAS ROTAS MODIFICADAS

### **Rotas com Suporte Multi-Hotel:**

- ✅ `/cotacao` - Criar, listar e atualizar cotações
- ✅ `/reservas` - Listar reservas por hotel
- ✅ `/users` - Criar e listar usuários por hotel
- ✅ `/userDashboard` - Dashboard filtrado por hotel
- ✅ `/dashboard/admin/*` - Dashboard administrativo por hotel
- ✅ `/enviarPDF/*` - Templates de email por hotel
- ✅ `/emailConfig` - Configuração de email por hotel
- ✅ `/dados-pagamento` - Gerenciamento de dados de pagamento

### **Novas Rotas Adicionadas:**

- 🆕 `POST /dados-pagamento` - Criar/atualizar dados de pagamento
- 🆕 `GET /dados-pagamento` - Listar todos os dados de pagamento

---

**Documento atualizado em:** Janeiro 2025  
**Versão:** 2.0.0  
**Status:** ✅ Implementado e Testado
