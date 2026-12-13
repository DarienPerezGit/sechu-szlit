import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MeUser } from "../App";
import { setSupabaseClient } from "../lib/supabase";
import { fakeJsonResponse } from "../test-helpers/fake-response";
import { createFakeSupabaseClient } from "../test-helpers/fake-supabase";
import { Shell } from "./Shell";

const CATALOGOS = {
  estadosCaso: [{ id: 1, codigo: "en_tramite", nombre: "En trámite" }],
  tiposAudiencia: [],
  sectores: [
    { id: 1, codigo: "comunicaciones", nombre: "Comunicaciones", esVertical: false, ordenPipeline: 1 },
    { id: 2, codigo: "seclo", nombre: "SECLO", esVertical: false, ordenPipeline: 2 },
  ],
  tiposActa: [],
  estadosActa: [],
};

function stubApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (path: string) => {
      const body = path.includes("/catalogos") ? CATALOGOS : [];
      return fakeJsonResponse({ status: 200, body: JSON.stringify(body) });
    }),
  );
}

const usuario = (perfil: MeUser["perfil"]): MeUser => ({
  id: "u-1",
  email: "persona@estudio.com",
  role: perfil === "asistente" ? "asistente" : "abogado",
  roles: [],
  esTitular: perfil === "titular",
  perfil,
  estudioId: "e-1",
});

afterEach(() => {
  setSupabaseClient(null);
  vi.unstubAllGlobals();
  window.location.hash = "";
});

async function renderShell(perfil: MeUser["perfil"]) {
  createFakeSupabaseClient({ sessionToken: "tok" });
  stubApi();
  render(<Shell user={usuario(perfil)} onLogout={() => {}} />);
  const nav = await screen.findByRole("complementary", { name: "Navegación principal" });
  await within(nav).findByText("Sectores");
  return nav;
}

describe("Shell por perfil", () => {
  it("el titular ve Equipo y el CTA Nueva carpeta", async () => {
    const nav = await renderShell("titular");
    expect(within(nav).getByRole("link", { name: "Equipo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Nueva carpeta/ })).toBeTruthy();
  });

  it("el abogado crea carpetas pero no ve Equipo", async () => {
    const nav = await renderShell("abogado");
    expect(within(nav).queryByRole("link", { name: "Equipo" })).toBeNull();
    expect(screen.getByRole("button", { name: /Nueva carpeta/ })).toBeTruthy();
  });

  it("el asistente no tiene Nueva carpeta ni Equipo", async () => {
    const nav = await renderShell("asistente");
    expect(within(nav).queryByRole("link", { name: "Equipo" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Nueva carpeta/ })).toBeNull();
  });

  it("lista los sectores con link a la lista filtrada", async () => {
    const nav = await renderShell("titular");
    expect(within(nav).getByRole("link", { name: /SECLO/ }).getAttribute("href")).toBe("#/carpetas?sector=seclo");
  });
});
