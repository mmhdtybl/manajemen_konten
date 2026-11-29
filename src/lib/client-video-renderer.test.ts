import { describe, expect, it } from "vitest";
import { selectMotionTreatment } from "./client-video-renderer";

describe("brief motion treatment", () => {
  it("uses a product move for skincare briefs", () => {
    expect(selectMotionTreatment("UGC serum sebelum sesudah")).toBe("product");
  });

  it("uses a detail move when the brief asks for fabric detail", () => {
    expect(selectMotionTreatment("close-up tekstur fabric")).toBe("detail");
  });

  it("keeps the lookbook sequence for outfit videos", () => {
    expect(selectMotionTreatment("OOTD full body spin")).toBe("lookbook");
  });
});
