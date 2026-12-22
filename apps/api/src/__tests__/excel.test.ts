import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import {
  parseImportFile,
  previewImportFile,
} from "../modules/imports/file-parser.js";

type XlsxModule = typeof XLSX;

function resolveXlsx(): XlsxModule {
  if (typeof XLSX.read === "function") {
    return XLSX;
  }
  const maybeDefault = (XLSX as unknown as { default?: XlsxModule }).default;
  if (maybeDefault && typeof maybeDefault.read === "function") {
    return maybeDefault;
  }
  throw new Error("Библиотека xlsx недоступна в среде выполнения");
}

test("Чтение обычной книги Excel (.xlsx) с кириллицей", () => {
  const xlsx = resolveXlsx();
  const workbook = xlsx.utils.book_new();
  const worksheet = xlsx.utils.aoa_to_sheet([
    ["Артикул", "Наименование", "Цена", "Остаток", "Категория", "Бренд", "Описание"],
    [
      "КР-101",
      "Керамическая кружка «Север»",
      1490,
      12,
      "Посуда",
      "Мастерская",
      "Ручная глазурь, объём 380 мл",
    ],
    [
      "ПЛ-202",
      "Льняной плед тёплый",
      4290,
      5,
      "Текстиль",
      "Уют",
      "Натуральный умягчённый лён",
    ],
  ]);
  xlsx.utils.book_append_sheet(workbook, worksheet, "Лист1");

  const raw = xlsx.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  }) as Uint8Array;
  const buffer = Buffer.from(raw);

  const preview = previewImportFile({
    fileName: "каталог.xlsx",
    buffer,
  });
  assert.equal(preview.format, "xlsx");
  assert.equal(preview.sheetName, "Лист1");
  assert.equal(preview.totalRows, 2);
  assert.equal(preview.suggestedMapping.sku, "Артикул");
  assert.equal(preview.suggestedMapping.title, "Наименование");
  assert.equal(preview.suggestedMapping.price, "Цена");

  const parsed = parseImportFile({
    fileName: "каталог.xlsx",
    buffer,
  });
  assert.equal(parsed.format, "xlsx");
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.products.length, 2);

  const first = parsed.products[0];
  assert.ok(first);
  assert.equal(first.title, "Керамическая кружка «Север»");
  assert.equal(first.categoryName, "Посуда");
  assert.equal(first.vendor, "Мастерская");
  assert.equal(first.description, "Ручная глазурь, объём 380 мл");
  assert.equal(first.variants[0]?.sku, "КР-101");
  assert.equal(first.variants[0]?.priceKopecks, 149_000);
  assert.equal(first.variants[0]?.inventoryQty, 12);

  const second = parsed.products[1];
  assert.ok(second);
  assert.equal(second.title, "Льняной плед тёплый");
  assert.equal(second.variants[0]?.sku, "ПЛ-202");
  assert.equal(second.variants[0]?.priceKopecks, 429_000);
  assert.equal(second.variants[0]?.inventoryQty, 5);
});
