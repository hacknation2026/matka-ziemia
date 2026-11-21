import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import toast from "react-hot-toast";
import LoginForm from "./LoginForm";

const signInWithPassword = jest.fn();
const push = jest.fn();

jest.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signInWithPassword } }),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: jest.fn() }),
}));
jest.mock("react-hot-toast", () => ({ success: jest.fn(), error: jest.fn() }));

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText("E-mail"), "a@b.pl");
  await userEvent.type(screen.getByLabelText("Hasło"), "sekret123");
  await userEvent.click(screen.getByRole("button", { name: "Zaloguj się" }));
}

describe("LoginForm", () => {
  beforeEach(() => jest.clearAllMocks());

  it("loguje przez Supabase i przechodzi do panelu", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    render(<LoginForm />);
    await fillAndSubmit();

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.pl",
      password: "sekret123",
    });
    expect(push).toHaveBeenCalledWith("/dashboard");
  });

  it("pokazuje błąd przy złym haśle i zostaje na stronie", async () => {
    signInWithPassword.mockResolvedValue({ error: new Error("bad") });
    render(<LoginForm />);
    await fillAndSubmit();

    expect(toast.error).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });
});
