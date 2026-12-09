import { act, fireEvent, screen } from "@testing-library/react";

import { useToast } from "@/app/_lib/hook/useToast";
import { PrintRequestsPageForm } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPageForm";
import { Composition } from "@/config/composition";
import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import {
  MockAttachmentResponseDTO,
  MockContestResponseDTO,
  MockPrintRequestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("PrintRequestsPageForm", () => {
  const file = new File(["code"], "main.cpp", { type: "text/plain" });

  async function fillAndSubmit() {
    fireEvent.change(screen.getByTestId("print-request-form-file"), {
      target: { files: [file] },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId("print-request-form-submit"));
    });
  }

  it("uploads the file and creates a print request for it", async () => {
    const onClose = jest.fn();
    const onCreate = jest.fn();
    const contest = MockContestResponseDTO();
    const attachment = MockAttachmentResponseDTO();
    const printRequest = MockPrintRequestResponseDTO({ attachment });
    (Composition.attachmentWriter.upload as jest.Mock).mockResolvedValue(
      attachment,
    );
    (Composition.printRequestWriter.create as jest.Mock).mockResolvedValue(
      printRequest,
    );

    await renderWithProviders(
      <PrintRequestsPageForm onClose={onClose} onCreate={onCreate} />,
      { contest },
    );
    await fillAndSubmit();

    expect(Composition.attachmentWriter.upload).toHaveBeenCalledWith(
      contest.id,
      AttachmentContext.SUBMISSION_CODE,
      file,
    );
    expect(Composition.printRequestWriter.create).toHaveBeenCalledWith(
      contest.id,
      { attachmentId: attachment.id },
    );
    expect(useToast().success).toHaveBeenCalled();
    expect(onCreate).toHaveBeenCalledWith(printRequest);
    expect(onClose).toHaveBeenCalled();
  });

  it("shows toast when creation fails", async () => {
    const onClose = jest.fn();
    const onCreate = jest.fn();
    (Composition.attachmentWriter.upload as jest.Mock).mockRejectedValue(
      new Error("Upload failed"),
    );

    await renderWithProviders(
      <PrintRequestsPageForm onClose={onClose} onCreate={onCreate} />,
      { contest: MockContestResponseDTO() },
    );
    await fillAndSubmit();

    expect(onCreate).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(useToast().error).toHaveBeenCalled();
  });

  it("calls onClose when cancelled", async () => {
    const onClose = jest.fn();

    await renderWithProviders(
      <PrintRequestsPageForm onClose={onClose} onCreate={jest.fn()} />,
      { contest: MockContestResponseDTO() },
    );
    fireEvent.click(screen.getByTestId("print-request-form-cancel"));

    expect(onClose).toHaveBeenCalled();
  });
});
