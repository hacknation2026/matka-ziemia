import { authErrorMessage } from "./authErrors";

describe("authErrorMessage", () => {
  it("tłumaczy znane kody błędów Supabase", () => {
    expect(authErrorMessage({ code: "same_password" }, "x")).toBe(
      "Nowe hasło musi być inne niż obecne.",
    );
  });
  it("dla nieznanego kodu i braku kodu zwraca tekst zastępczy", () => {
    expect(authErrorMessage({ code: "cos_nowego" }, "Nie udało się.")).toBe(
      "Nie udało się.",
    );
    expect(authErrorMessage({}, "Nie udało się.")).toBe("Nie udało się.");
  });
});
