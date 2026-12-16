import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import AboForm from "../AboForm";

// ── Mocks ────────────────────────────────────────────────────────────────────

vi.mock("next-intl", () => ({
  useTranslations: () => {
    const t = (key) => key;
    t.raw = (key) => (/benefits/i.test(key) ? [key] : key);
    return t;
  },
}));

// Los componentes hijos complejos no son relevantes para estos tests
vi.mock("../GiftSelector", () => ({ default: () => null }));
vi.mock("../TermsCheckboxes", () => ({ default: () => null }));
vi.mock("../../PromoForm/PromoGiftSection", () => ({
  default: () => null,
  PromoBanner: () => null,
}));

// Mock del fetch (llamada al banner en useEffect)
beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({
    json: vi.fn().mockResolvedValue([]),
  });
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("AboForm — visibilidad condicional", () => {
  it("muestra el card de regalo por defecto (tipo NORMAL)", () => {
    render(<AboForm gifts={[]} />);
    expect(screen.getByText("giftQuestion")).toBeInTheDocument();
  });

  it("oculta el card de regalo al seleccionar TRIAL", () => {
    render(<AboForm gifts={[]} />);
    fireEvent.click(screen.getByText("trialName"));
    expect(screen.queryByText("giftQuestion")).not.toBeInTheDocument();
  });

  it("vuelve a mostrar el card de regalo al cambiar de TRIAL a NORMAL", () => {
    render(<AboForm gifts={[]} />);
    fireEvent.click(screen.getByText("trialName"));
    fireEvent.click(screen.getByText("normalName"));
    expect(screen.getByText("giftQuestion")).toBeInTheDocument();
  });

  it("muestra el InfoBox de NORMAL al cargar el formulario", () => {
    render(<AboForm gifts={[]} />);
    expect(screen.getByText("details.normal.info")).toBeInTheDocument();
  });

  it("muestra el card de Förderabo al seleccionar SUPPORTER", () => {
    render(<AboForm gifts={[]} />);
    fireEvent.click(screen.getByText("supporterName"));
    expect(screen.getByText("details.supporter.intro")).toBeInTheDocument();
  });

  it("muestra el InfoBox de REDUCED al seleccionar Ermäßigtes Abo", () => {
    render(<AboForm gifts={[]} />);
    fireEvent.click(screen.getByText("reducedName"));
    expect(screen.getByText("details.reduced.info")).toBeInTheDocument();
  });

  it("muestra las opciones de variante al seleccionar TRIAL", () => {
    render(<AboForm gifts={[]} />);
    fireEvent.click(screen.getByText("trialName"));
    expect(screen.getByText("details.trial.variantNormal")).toBeInTheDocument();
    expect(screen.getByText("details.trial.variantReduced")).toBeInTheDocument();
  });
});

describe("AboForm — validación de donación (SUPPORTER)", () => {
  it("arranca con 10 € de Förderung elegidos (el precio 'ab 69 €' ya los cuenta)", () => {
    render(<AboForm gifts={[]} />);
    fireEvent.click(screen.getByText("supporterName"));
    expect(screen.getByRole("radio", { name: "10 €" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  function renderAndOpenDonation() {
    render(<AboForm gifts={[]} />);
    fireEvent.click(screen.getByText("supporterName"));
    // la Förderung ya está a la vista: "Anderer Betrag" abre el campo libre
    fireEvent.click(screen.getByText("details.supporter.other"));
  }

  it("muestra error cuando la donación es menor a 10€", () => {
    renderAndOpenDonation();
    fireEvent.change(screen.getByPlaceholderText("10"), {
      target: { value: "5" },
    });
    expect(
      screen.getByText("details.supporter.amountMinError")
    ).toBeInTheDocument();
  });

  it("no muestra error cuando la donación es exactamente 10€", () => {
    renderAndOpenDonation();
    fireEvent.change(screen.getByPlaceholderText("10"), {
      target: { value: "10" },
    });
    expect(
      screen.queryByText("details.supporter.amountMinError")
    ).not.toBeInTheDocument();
  });

  it("muestra error cuando el valor no es un número entero", () => {
    renderAndOpenDonation();
    fireEvent.change(screen.getByPlaceholderText("10"), {
      target: { value: "abc" },
    });
    expect(
      screen.getByText("details.supporter.amountInteger")
    ).toBeInTheDocument();
  });

  it("limpia el error al vaciar el campo", () => {
    renderAndOpenDonation();
    fireEvent.change(screen.getByPlaceholderText("10"), {
      target: { value: "5" },
    });
    fireEvent.change(screen.getByPlaceholderText("10"), {
      target: { value: "" },
    });
    expect(
      screen.queryByText("details.supporter.amountMinError")
    ).not.toBeInTheDocument();
  });
});

describe("AboForm — pedido de Digital-Abo en Matomo", () => {
  // Fuera de ila-web.de el evento no se manda: se escribe en la consola
  const submit = async (props, success = true) => {
    global.fetch = vi.fn().mockResolvedValue({
      json: vi.fn().mockResolvedValue({ success }),
    });
    window.scrollTo = vi.fn();
    const { container } = render(<AboForm gifts={[]} {...props} />);
    fireEvent.submit(container.querySelector("form"));
    await screen.findByText(success ? "successTitle" : "errorTitle");
  };
  let debug;

  beforeEach(() => {
    localStorage.setItem("cookiesAccepted", "true");
    sessionStorage.clear();
    debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    debug.mockClear();
  });

  it("cuenta el pedido para el lugar del último clic", async () => {
    sessionStorage.setItem("ila-abo-source", "Artikelende");
    await submit({ digital: true });
    expect(debug).toHaveBeenCalledWith(
      "[matomo]",
      "DIGIabo",
      "Bestellt",
      "Artikelende",
    );
    expect(sessionStorage.getItem("ila-abo-source")).toBeNull();
  });

  it("sin clic previo lo cuenta como otro camino", async () => {
    await submit({ digital: true });
    expect(debug).toHaveBeenCalledWith(
      "[matomo]",
      "DIGIabo",
      "Bestellt",
      "Andere Wege",
    );
  });

  it("no cuenta los envíos con error ni el abo impreso", async () => {
    await submit({ digital: true }, false);
    await submit({});
    expect(debug).not.toHaveBeenCalled();
  });

  it("no cuenta el pedido si se rechazaron las cookies", async () => {
    localStorage.setItem("cookiesAccepted", "false");
    await submit({ digital: true });
    expect(debug).not.toHaveBeenCalled();
  });
});

describe("AboForm — protección contra bots", () => {
  it("manda la trampa vacía y la hora en que se abrió el formulario", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      json: vi.fn().mockResolvedValue({ success: true }),
    });
    window.scrollTo = vi.fn();
    const before = Date.now();
    const { container } = render(<AboForm gifts={[]} />);
    fireEvent.submit(container.querySelector("form"));
    await screen.findByText("successTitle");
    const call = global.fetch.mock.calls.find(([url]) => url === "/api/subscriptions");
    const body = JSON.parse(call[1].body);
    expect(body.website).toBe("");
    expect(body.formStartedAt).toBeGreaterThanOrEqual(before);
  });
});
