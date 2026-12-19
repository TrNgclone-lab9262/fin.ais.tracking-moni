import test from "node:test";
import assert from "node:assert/strict";
import { packNoteWithFeedback, unpackNoteWithFeedback } from "./transactionFeedback";

test("packNoteWithFeedback & unpackNoteWithFeedback round-trips note, valueTag, and coupleReview", () => {
  const packed = packNoteWithFeedback(
    "Đi siêu thị cuối tuần",
    "WORTH_IT",
    {
      status: "CONFIRMED",
      comment: "Hợp lý rồi chồng nhé",
      updatedBy: "WIFE",
      updatedAt: "2026-11-12T08:00:00.000Z",
    }
  );

  assert.ok(packed && packed.includes("Đi siêu thị cuối tuần"));
  const unpacked = unpackNoteWithFeedback(packed);
  assert.equal(unpacked.note, "Đi siêu thị cuối tuần");
  assert.equal(unpacked.valueTag, "WORTH_IT");
  assert.deepEqual(unpacked.coupleReview, {
    status: "CONFIRMED",
    comment: "Hợp lý rồi chồng nhé",
    updatedBy: "WIFE",
    updatedAt: "2026-11-12T08:00:00.000Z",
  });
});

test("packNoteWithFeedback handles feedback without user note and strips existing markers", () => {
  const packedNoNote = packNoteWithFeedback(undefined, "WASTEFUL");
  assert.ok(packedNoNote);
  const unpacked = unpackNoteWithFeedback(packedNoNote);
  assert.equal(unpacked.note, undefined);
  assert.equal(unpacked.valueTag, "WASTEFUL");
  assert.equal(unpacked.coupleReview, undefined);

  // When feedback is cleared, clean note remains without leftover marker
  const cleared = packNoteWithFeedback(packedNoNote, undefined, undefined);
  assert.equal(cleared, undefined);

  const clearedWithNote = packNoteWithFeedback(
    "Mua đồ gia dụng\n⟪hm:{\"v\":\"WORTH_IT\"}⟫",
    undefined,
    undefined
  );
  assert.equal(clearedWithNote, "Mua đồ gia dụng");
});

test("unpackNoteWithFeedback handles plain notes and malformed markers gracefully", () => {
  assert.deepEqual(unpackNoteWithFeedback("   "), {});
  assert.deepEqual(unpackNoteWithFeedback("Cà phê sáng"), { note: "Cà phê sáng" });
  const bad = unpackNoteWithFeedback("Ăn tối\n⟪hm:{not_valid_json}⟫");
  assert.equal(bad.note, "Ăn tối\n⟪hm:{not_valid_json}⟫");
  assert.equal(bad.valueTag, undefined);
});
