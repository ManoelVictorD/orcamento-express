// Elevação onda 8 (16/12/2026): guarda anti-innerHTML dinâmico e
// anti-monolito de UI (arquivo de código de UI >800 linhas reprova).
// Pausa de design: nenhum arquivo de interface foi alterado nesta onda.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

function arquivos(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.(js|mjs|ts|tsx|jsx|html)$/.test(nome) && !/\.test\./.test(nome)) out.push(caminho);
  }
  return out;
}

describe("elevação — innerHTML seguro e monolito de UI", () => {
  it("nenhum innerHTML/outerHTML/document.write/dangerouslySetInnerHTML em src", () => {
    for (const arquivo of arquivos(SRC)) {
      const codigo = readFileSync(arquivo, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      expect(codigo, arquivo).not.toMatch(/\.(innerHTML|outerHTML)\s*\+?=/);
      expect(codigo, arquivo).not.toMatch(/document\.write\s*\(/);
      expect(codigo, arquivo).not.toContain("dangerouslySetInnerHTML");
    }
  });

  it("nenhum arquivo de código de UI acima de 800 linhas", () => {
    for (const arquivo of arquivos(SRC)) {
      const linhas = readFileSync(arquivo, "utf8").split("\n").length;
      expect(linhas, arquivo).toBeLessThanOrEqual(800);
    }
  });
});

// Regressao 2026-12-19 (AUD-04): axe serious color-contrast no selo
// "100% offline" (terra-300 #fdba74 sobre o fundo do selo rendia 3,95:1,
// abaixo dos 4,5:1 do WCAG AA para texto pequeno). O selo usa terra-100
// (#ffedd5, 5,82:1 sobre o mesmo fundo).
describe("regressao color-contrast do selo offline", () => {
  it("selo 100% offline usa text-terra-100, nunca text-terra-300", () => {
    const app = readFileSync(join(SRC, "App.tsx"), "utf8");
    expect(app).toContain('<strong className="text-terra-100">100% offline</strong>');
    expect(app).not.toContain('<strong className="text-terra-300">100% offline</strong>');
  });
});
