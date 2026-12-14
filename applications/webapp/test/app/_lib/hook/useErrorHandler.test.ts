import { act } from "@testing-library/react";
import { useNavigate } from "react-router-dom";

import { useErrorHandlerRoot } from "@/app/_lib/hook/useErrorHandler";
import { useToast } from "@/app/_lib/hook/useToast";
import { ConflictException } from "@/domain/exception/ConflictException";
import { ForbiddenException } from "@/domain/exception/ForbiddenException";
import { ServiceUnavailableException } from "@/domain/exception/ServiceUnavailableException";
import { UnauthorizedException } from "@/domain/exception/UnauthorizedException";
import { renderHookWithProviders } from "@/test/render-with-providers";

describe("useErrorHandler hook", () => {
  beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));

  it("routes built-in exceptions and allows custom handlers to override them", async () => {
    const navigate = useNavigate();
    const { result } = await renderHookWithProviders(() =>
      useErrorHandlerRoot("contest"),
    );

    await act(async () =>
      result.current.handle(new UnauthorizedException("expired")),
    );

    expect(navigate).toHaveBeenCalledWith(
      expect.stringContaining("expired=true"),
    );

    await act(async () =>
      result.current.handle(new ForbiddenException("denied")),
    );
    expect(navigate).toHaveBeenLastCalledWith(
      expect.stringContaining("/error/403"),
    );

    const custom = jest.fn();
    await act(async () =>
      result.current.handle(new ServiceUnavailableException("offline"), {
        ServiceUnavailableException: custom,
      }),
    );

    expect(custom).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ServiceUnavailableException" }),
    );
  });

  it("tells the user to reload when the data was changed by someone else", async () => {
    const { result } = await renderHookWithProviders(() =>
      useErrorHandlerRoot("contest"),
    );

    await act(async () =>
      result.current.handle(new ConflictException("outdated"), {
        default: jest.fn(),
      }),
    );

    expect(useToast().error).toHaveBeenCalledWith(
      "_lib.hook.useErrorHandler.conflict",
    );
    expect(useNavigate()).not.toHaveBeenCalled();
  });

  it.each([
    [UnauthorizedException, "/contest/sign-in?expired=true"],
    [ForbiddenException, "/error/403"],
    [ServiceUnavailableException, "/error/503"],
  ])("routes %s when its class name is minified", async (Exception, path) => {
    const originalName = Exception.name;
    Object.defineProperty(Exception, "name", { value: "n" });
    try {
      const { result } = await renderHookWithProviders(() =>
        useErrorHandlerRoot("contest"),
      );

      await act(async () => result.current.handle(new Exception("failed")));

      expect(useNavigate()).toHaveBeenCalledWith(expect.stringContaining(path));
    } finally {
      Object.defineProperty(Exception, "name", { value: originalName });
    }
  });
});
