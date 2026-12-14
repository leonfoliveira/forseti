import axios, { AxiosError, AxiosHeaders, AxiosResponse } from "axios";
import { mock } from "jest-mock-extended";

import { AxiosClient } from "@/adapter/axios/AxiosClient";
import { BusinessException } from "@/domain/exception/BusinessException";
import { ConflictException } from "@/domain/exception/ConflictException";
import { ForbiddenException } from "@/domain/exception/ForbiddenException";
import { NotFoundException } from "@/domain/exception/NotFoundException";
import { ServerException } from "@/domain/exception/ServerException";
import { ServiceUnavailableException } from "@/domain/exception/ServiceUnavailableException";
import { UnauthorizedException } from "@/domain/exception/UnauthorizedException";
import { Logger } from "@/port/output/logger/Logger";
import { ServerClock } from "@/util/ServerClock";

describe("AxiosClient", () => {
  const request = jest.spyOn(axios, "request");
  const client = new AxiosClient("https://api.example.test", mock<Logger>());

  afterEach(() => {
    ServerClock.reset();
    request.mockReset();
    document.cookie = "csrf_token=; Max-Age=0; path=/";
  });

  it("builds requests with the base URL and credentials", async () => {
    const response = { data: { ok: true } } as AxiosResponse<{ ok: boolean }>;
    request.mockResolvedValue(response);

    await expect(client.get<{ ok: boolean }>("/resource")).resolves.toBe(
      response,
    );
    expect(request).toHaveBeenCalledWith({
      method: "GET",
      url: "https://api.example.test/resource",
      withCredentials: true,
    });
  });

  it("follows the server clock of successful and error responses", async () => {
    jest.setSystemTime(new Date("2026-05-15T12:00:00.000Z"));
    const serverTime = Date.now() + 60_000;
    request.mockResolvedValueOnce({
      data: {},
      headers: { [ServerClock.HEADER]: String(serverTime) },
    } as unknown as AxiosResponse);

    await client.get("/resource");

    expect(ServerClock.now()).toBe(serverTime);

    request.mockRejectedValueOnce(
      new AxiosError("conflict", "409", undefined, undefined, {
        status: 409,
        data: { message: "conflict" },
        headers: { [ServerClock.HEADER]: String(serverTime - 120_000) },
      } as unknown as AxiosResponse),
    );

    await expect(client.get("/resource")).rejects.toThrow(ConflictException);
    expect(ServerClock.now()).toBe(serverTime - 120_000);
  });

  it("preserves caller configuration and injects the CSRF cookie", async () => {
    document.cookie = "csrf_token=csrf-value; path=/";
    request.mockResolvedValue({ data: "created" } as AxiosResponse<string>);
    const config = { headers: { "content-type": "application/json" } };

    await client.post("/items", { ...config, data: { name: "test" } });

    expect(request).toHaveBeenCalledWith({
      method: "POST",
      url: "https://api.example.test/items",
      withCredentials: true,
      headers: {
        "content-type": "application/json",
        [AxiosClient.CSRF_HEADER_NAME]: "csrf-value",
      },
      data: { name: "test" },
    });
  });

  it.each([
    [400, BusinessException],
    [401, UnauthorizedException],
    [403, ForbiddenException],
    [404, NotFoundException],
    [409, ConflictException],
    [503, ServiceUnavailableException],
    [500, ServerException],
  ])("maps HTTP %i errors to %s", async (status, ExceptionType) => {
    const response = {
      status,
      data: { message: "request failed" },
      headers: {},
      config: { headers: new AxiosHeaders() },
    } as AxiosResponse;
    request.mockRejectedValue(
      new AxiosError(
        "axios error",
        undefined,
        { headers: new AxiosHeaders() },
        {},
        response,
      ),
    );

    await expect(client.get("/resource")).rejects.toBeInstanceOf(ExceptionType);
  });

  it("rethrows non-Axios errors", async () => {
    const error = new Error("network unavailable");
    request.mockRejectedValue(error);

    await expect(client.get("/resource")).rejects.toBe(error);
  });

  it("issues DELETE requests and resolves without a response body", async () => {
    request.mockResolvedValue({ data: undefined } as AxiosResponse);

    await expect(client.delete("/resource")).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith({
      method: "DELETE",
      url: "https://api.example.test/resource",
      withCredentials: true,
    });
  });
});
