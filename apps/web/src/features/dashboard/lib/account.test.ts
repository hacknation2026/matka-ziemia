import { displayName, initials } from "./account";

describe("initials", () => {
  it("bierze pierwsze litery dwóch pierwszych słów", () => {
    expect(initials("Jan Kowalski")).toBe("JK");
    expect(initials("łucja maria nowak")).toBe("ŁM");
  });
  it("z e-maila bierze część przed @", () => {
    expect(initials("jan.kowalski@przyklad.pl")).toBe("JK");
    expect(initials("rolnik@przyklad.pl")).toBe("R");
  });
  it("pusty tekst daje znak zapytania", () => {
    expect(initials("")).toBe("?");
  });
});

describe("displayName", () => {
  it("woli pełne imię z Google przed nazwą użytkownika", () => {
    expect(displayName({ full_name: "Jan Kowalski", username: "jk" })).toBe(
      "Jan Kowalski",
    );
    expect(displayName({ username: "jankowalski" })).toBe("jankowalski");
  });
  it("nazwa ustawiona w Ustawieniach wygrywa z nazwą z Google", () => {
    expect(
      displayName({ display_name: "Janek", full_name: "Jan Kowalski" }),
    ).toBe("Janek");
  });
  it("pomija puste i nietekstowe wartości", () => {
    expect(displayName({ full_name: "  ", username: 5 })).toBeUndefined();
    expect(displayName(undefined)).toBeUndefined();
    expect(displayName({ full_name: "", username: "jk" })).toBe("jk");
  });
});
