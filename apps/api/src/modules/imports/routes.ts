import type {} from "@fastify/multipart";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  marketplaceCodeSchema,
  PLANS,
  uuidSchema,
} from "@vitrina/shared";
import {
  getClientIp,
  recordAuditLog,
  requireStoreAccess,
} from "../../lib/auth.js";
import { badRequest, parseBody } from "../../lib/errors.js";
import {
  disconnectMarketplaceConnection,
  executeFileImport,
  getImportJobById,
  listImportJobs,
  listMarketplaceConnections,
  previewUploadedImportFile,
  startMarketplaceImport,
  testMarketplaceConnection,
  upsertMarketplaceConnection,
} from "./service.js";
import {
  columnMappingSchema,
  executeFileImportJsonBodySchema,
  filePreviewJsonBodySchema,
  importFileFormatSchema,
  importJobsQuerySchema,
  priceRoundingModeSchema,
  startMarketplaceImportBodySchema,
  testMarketplaceConnectionBodySchema,
  upsertMarketplaceConnectionBodySchema,
  type ColumnMapping,
  type ImportFileFormat,
  type PriceRoundingMode,
} from "./types.js";

const storeParamsSchema = z.object({
  storeId: uuidSchema,
});

const marketplaceParamsSchema = z.object({
  storeId: uuidSchema,
  marketplace: marketplaceCodeSchema,
});

const importJobParamsSchema = z.object({
  storeId: uuidSchema,
  jobId: uuidSchema,
});

const MANAGE_IMPORTS_ROLES = ["owner", "admin", "manager"] as const;
const DISCONNECT_ROLES = ["owner", "admin"] as const;

interface ParsedMultipartFilePayload {
  buffer?: Buffer;
  fileName?: string;
  fields: Record<string, string>;
}

async function readMultipartFileAndFields(
  request: FastifyRequest,
): Promise<ParsedMultipartFilePayload> {
  const fields: Record<string, string> = {};
  let buffer: Buffer | undefined;
  let fileName: string | undefined;

  for await (const part of request.parts()) {
    if (part.type === "file") {
      if (!buffer) {
        buffer = await part.toBuffer();
        fileName = part.filename;
      } else {
        // Drain any secondary unexpected file stream cleanly
        await part.toBuffer();
      }
    } else if (typeof part.value === "string") {
      fields[part.fieldname] = part.value;
    }
  }

  return {
    ...(buffer ? { buffer } : {}),
    ...(fileName ? { fileName } : {}),
    fields,
  };
}

function parseOptionalColumnMappingJson(
  raw: string | undefined,
): ColumnMapping | undefined {
  if (!raw || raw.trim().length === 0) {
    return undefined;
  }
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    throw badRequest(
      "Поле columnMapping должно содержать валидный JSON-объект сопоставления колонок.",
    );
  }
  return parseBody(columnMappingSchema, parsedJson);
}

function parseOptionalBooleanField(
  raw: string | undefined,
  defaultValue: boolean,
): boolean {
  if (raw === undefined || raw.trim().length === 0) {
    return defaultValue;
  }
  const lower = raw.trim().toLowerCase();
  if (lower === "true" || lower === "1" || lower === "yes" || lower === "on") {
    return true;
  }
  if (lower === "false" || lower === "0" || lower === "no" || lower === "off") {
    return false;
  }
  return defaultValue;
}

function parseOptionalMarkupField(raw: string | undefined): number {
  if (raw === undefined || raw.trim().length === 0) {
    return 0;
  }
  const num = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(num) || num < -50 || num > 200) {
    throw badRequest(
      "Наценка/скидка priceMarkupPercent должна быть целым числом от -50 до 200.",
    );
  }
  return num;
}

function parseOptionalFormatField(
  raw: string | undefined,
): ImportFileFormat | undefined {
  if (!raw || raw.trim().length === 0) {
    return undefined;
  }
  return parseBody(importFileFormatSchema, raw.trim().toLowerCase());
}

function parseOptionalRoundingField(
  raw: string | undefined,
): PriceRoundingMode {
  if (!raw || raw.trim().length === 0) {
    return "none";
  }
  return parseBody(priceRoundingModeSchema, raw.trim());
}

export async function registerImportRoutes(
  app: FastifyInstance,
): Promise<void> {
  // --------------------------------------------------------------------------
  // 1. GET /api/stores/:storeId/marketplaces
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/marketplaces", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    const { access } = await requireStoreAccess(request, storeId);

    const connections = await listMarketplaceConnections(storeId);
    const plan = PLANS[access.subscription?.planCode ?? "starter"];

    return {
      connections,
      syncIntervalMinutes: plan.quotas.syncIntervalMinutes,
      planCode: plan.code,
      planName: plan.name,
    };
  });

  // --------------------------------------------------------------------------
  // 2. PUT /api/stores/:storeId/marketplaces/:marketplace
  // --------------------------------------------------------------------------
  app.put("/api/stores/:storeId/marketplaces/:marketplace", async (request) => {
    const { storeId, marketplace } = parseBody(
      marketplaceParamsSchema,
      request.params,
    );
    const { auth } = await requireStoreAccess(
      request,
      storeId,
      MANAGE_IMPORTS_ROLES,
    );
    const body = parseBody(upsertMarketplaceConnectionBodySchema, request.body);

    const connection = await upsertMarketplaceConnection(
      storeId,
      marketplace,
      body,
    );

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "marketplace.connected",
      entityType: "marketplace_connection",
      entityId: connection.id,
      metadata: {
        marketplace,
        isSandbox: connection.isSandbox,
        syncStockEnabled: connection.syncStockEnabled,
        syncPricesEnabled: connection.syncPricesEnabled,
        priceMarkupPercent: connection.priceMarkupPercent,
      },
      ipAddress: getClientIp(request),
    });

    return { connection };
  });

  // --------------------------------------------------------------------------
  // 3. DELETE /api/stores/:storeId/marketplaces/:marketplace
  // --------------------------------------------------------------------------
  app.delete(
    "/api/stores/:storeId/marketplaces/:marketplace",
    async (request) => {
      const { storeId, marketplace } = parseBody(
        marketplaceParamsSchema,
        request.params,
      );
      const { auth } = await requireStoreAccess(
        request,
        storeId,
        DISCONNECT_ROLES,
      );

      const result = await disconnectMarketplaceConnection(
        storeId,
        marketplace,
      );

      await recordAuditLog({
        storeId,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        action: "marketplace.disconnected",
        entityType: "marketplace_connection",
        entityId: marketplace,
        metadata: { marketplace },
        ipAddress: getClientIp(request),
      });

      return result;
    },
  );

  // --------------------------------------------------------------------------
  // 4. POST /api/stores/:storeId/marketplaces/:marketplace/test
  // --------------------------------------------------------------------------
  app.post(
    "/api/stores/:storeId/marketplaces/:marketplace/test",
    async (request) => {
      const { storeId, marketplace } = parseBody(
        marketplaceParamsSchema,
        request.params,
      );
      await requireStoreAccess(request, storeId, MANAGE_IMPORTS_ROLES);

      const body =
        request.body !== undefined && request.body !== null
          ? parseBody(testMarketplaceConnectionBodySchema, request.body)
          : undefined;

      const testResult = await testMarketplaceConnection(
        storeId,
        marketplace,
        body,
      );

      return testResult;
    },
  );

  // --------------------------------------------------------------------------
  // 5. POST /api/stores/:storeId/imports/marketplace
  // --------------------------------------------------------------------------
  app.post(
    "/api/stores/:storeId/imports/marketplace",
    async (request, reply) => {
      const { storeId } = parseBody(storeParamsSchema, request.params);
      const { auth } = await requireStoreAccess(
        request,
        storeId,
        MANAGE_IMPORTS_ROLES,
      );
      const body = parseBody(startMarketplaceImportBodySchema, request.body);

      const result = await startMarketplaceImport(storeId, auth.userId, body);

      await recordAuditLog({
        storeId,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        action: "import.marketplace_executed",
        entityType: "import_job",
        entityId: result.job.id,
        metadata: {
          marketplace: body.marketplace,
          isSandbox: result.isSandbox,
          status: result.job.status,
          createdItems: result.job.createdItems,
          updatedItems: result.job.updatedItems,
          failedItems: result.job.failedItems,
        },
        ipAddress: getClientIp(request),
      });

      return reply.status(201).send(result);
    },
  );

  // --------------------------------------------------------------------------
  // 6. POST /api/stores/:storeId/imports/file/preview
  // --------------------------------------------------------------------------
  app.post("/api/stores/:storeId/imports/file/preview", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    await requireStoreAccess(request, storeId, MANAGE_IMPORTS_ROLES);

    if (request.isMultipart()) {
      const { buffer, fileName, fields } =
        await readMultipartFileAndFields(request);
      const format = parseOptionalFormatField(fields["format"]);
      const columnMapping = parseOptionalColumnMappingJson(
        fields["columnMapping"],
      );
      const text = fields["text"];
      const contentBase64 = fields["contentBase64"];
      const ymlUrl = fields["ymlUrl"];

      return previewUploadedImportFile({
        format,
        fileName: fileName ?? fields["fileName"],
        buffer,
        text,
        contentBase64,
        ymlUrl,
        columnMapping,
      });
    }

    const body = parseBody(filePreviewJsonBodySchema, request.body);
    return previewUploadedImportFile({
      format: body.format,
      fileName: body.fileName,
      contentBase64: body.contentBase64,
      text: body.text,
      ymlUrl: body.ymlUrl,
      columnMapping: body.columnMapping,
    });
  });

  // --------------------------------------------------------------------------
  // 7. POST /api/stores/:storeId/imports/file
  // --------------------------------------------------------------------------
  app.post("/api/stores/:storeId/imports/file", async (request, reply) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    const { auth } = await requireStoreAccess(
      request,
      storeId,
      MANAGE_IMPORTS_ROLES,
    );

    let result;

    if (request.isMultipart()) {
      const { buffer, fileName, fields } =
        await readMultipartFileAndFields(request);

      const format = parseOptionalFormatField(fields["format"]);
      const columnMapping = parseOptionalColumnMappingJson(
        fields["columnMapping"],
      );
      const priceMarkupPercent = parseOptionalMarkupField(
        fields["priceMarkupPercent"],
      );
      const roundingMode = parseOptionalRoundingField(fields["roundingMode"]);
      const autoPublish = parseOptionalBooleanField(fields["autoPublish"], true);
      const overwriteExisting = parseOptionalBooleanField(
        fields["overwriteExisting"],
        true,
      );
      const createCollections = parseOptionalBooleanField(
        fields["createCollections"],
        true,
      );

      result = await executeFileImport(storeId, auth.userId, {
        format,
        fileName: fileName ?? fields["fileName"],
        buffer,
        text: fields["text"],
        contentBase64: fields["contentBase64"],
        ymlUrl: fields["ymlUrl"],
        columnMapping,
        priceMarkupPercent,
        roundingMode,
        autoPublish,
        overwriteExisting,
        createCollections,
      });
    } else {
      const body = parseBody(executeFileImportJsonBodySchema, request.body);
      result = await executeFileImport(storeId, auth.userId, {
        format: body.format,
        fileName: body.fileName,
        contentBase64: body.contentBase64,
        text: body.text,
        ymlUrl: body.ymlUrl,
        columnMapping: body.columnMapping,
        priceMarkupPercent: body.priceMarkupPercent,
        roundingMode: body.roundingMode,
        autoPublish: body.autoPublish,
        overwriteExisting: body.overwriteExisting,
        createCollections: body.createCollections,
      });
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "import.file_executed",
      entityType: "import_job",
      entityId: result.job.id,
      metadata: {
        format: result.format,
        source: result.job.source,
        status: result.job.status,
        createdItems: result.job.createdItems,
        updatedItems: result.job.updatedItems,
        failedItems: result.job.failedItems,
      },
      ipAddress: getClientIp(request),
    });

    return reply.status(201).send(result);
  });

  // --------------------------------------------------------------------------
  // 8. GET /api/stores/:storeId/imports/jobs
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/imports/jobs", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    await requireStoreAccess(request, storeId);

    const query = parseBody(importJobsQuerySchema, request.query);
    const jobs = await listImportJobs(storeId, query);

    return { jobs };
  });

  // --------------------------------------------------------------------------
  // 9. GET /api/stores/:storeId/imports/jobs/:jobId
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/imports/jobs/:jobId", async (request) => {
    const { storeId, jobId } = parseBody(importJobParamsSchema, request.params);
    await requireStoreAccess(request, storeId);

    const job = await getImportJobById(storeId, jobId);

    return { job };
  });
}
