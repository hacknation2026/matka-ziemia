import { withRetry } from "./retry";

const transient = (e: unknown) =>
  e instanceof Error && e.message === "chwilowy";

describe("withRetry", () => {
  it("ponawia błąd przejściowy i zwraca wynik", async () => {
    let n = 0;
    const fn = async () => {
      if (++n < 3) throw new Error("chwilowy");
      return "ok";
    };
    await expect(
      withRetry(fn, { attempts: 3, baseDelayMs: 1, retryOn: transient }),
    ).resolves.toBe("ok");
    expect(n).toBe(3);
  });

  it("nie ponawia błędu trwałego", async () => {
    let n = 0;
    const fn = async () => {
      n++;
      throw new Error("nie znaleziono");
    };
    await expect(
      withRetry(fn, { attempts: 3, baseDelayMs: 1, retryOn: transient }),
    ).rejects.toThrow("nie znaleziono");
    expect(n).toBe(1);
  });

  it("przerywa po wyczerpaniu prób", async () => {
    let n = 0;
    const onRetry = jest.fn();
    const fn = async () => {
      n++;
      throw new Error("chwilowy");
    };
    await expect(
      withRetry(fn, {
        attempts: 2,
        baseDelayMs: 1,
        retryOn: transient,
        onRetry,
      }),
    ).rejects.toThrow("chwilowy");
    expect(n).toBe(2);
    expect(onRetry).toHaveBeenCalledWith(2, expect.any(Error));
  });

  it("nie zaczyna nowej próby po przekroczeniu limitu czasu", async () => {
    let n = 0;
    const fn = async () => {
      n++;
      throw new Error("chwilowy");
    };
    await expect(
      withRetry(fn, {
        attempts: 5,
        baseDelayMs: 50,
        deadlineMs: 10,
        retryOn: transient,
      }),
    ).rejects.toThrow("chwilowy");
    expect(n).toBe(1);
  });
});
