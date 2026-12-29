import test from "node:test";
import assert from "node:assert/strict";
import { buildReviewQueue, normalizeMemberStages, memberStageSummary } from "../src/lib/batch32-review-status.mjs";

test("review queue explains missing, ambiguous and unowned Sub-ID separately", () => {
  const queue = buildReviewQueue([
    { order_id:"A", order_amount:100, _subIdStatus:"missing" },
    { order_id:"B", order_amount:100, _subIdStatus:"ambiguous" },
    { order_id:"C", order_amount:100, _subIdStatus:"not_owned_or_market_mismatch" }
  ]);
  assert.deepEqual(queue.map(x=>x.reason_codes[0]), ["SUB_ID_MISSING","SUB_ID_AMBIGUOUS","SUB_ID_NOT_OWNED_OR_MARKET_MISMATCH"]);
  assert.ok(queue.every(x=>x.disposition==="review"));
});

test("review queue holds invalid order and malformed amount with explicit reason codes", () => {
  const [item] = buildReviewQueue([{ order_id:"", order_amount:null, _subIdStatus:"matched", tracking_token:"t" }]);
  assert.deepEqual(item.reason_codes, ["ORDER_ID_MISSING","ORDER_AMOUNT_INVALID"]);
  assert.equal(item.disposition,"review");
});

test("review queue classifies same-file duplicate, prior duplicate and conflicting order", () => {
  const first={order_id:"A",order_amount:100,tracking_token:"t",_subIdStatus:"matched"};
  const duplicate={...first};
  const conflict={...first,order_amount:200};
  const prior={order_id:"B",order_amount:100,tracking_token:"t"};
  const result=buildReviewQueue([first,duplicate,{...prior,_subIdStatus:"matched"},{...conflict,order_id:"A",_subIdStatus:"matched"}],[prior]);
  assert.equal(result[0].disposition,"eligible");
  assert.equal(result[1].reason_codes[0],"ORDER_DUPLICATE_IN_FILE");
  assert.equal(result[2].reason_codes[0],"ORDER_ALREADY_IMPORTED");
  assert.equal(result[3].reason_codes[0],"ORDER_DATA_CONFLICT");
});

test("member lifecycle keeps click, order, commission validation, approval and payout independent", () => {
  const stages=normalizeMemberStages({
    click:"clicked", order:"matched", commission_validation:"pending_validation",
    approval:"pending_approval", payout:"not_credited"
  });
  assert.deepEqual(stages,{click:"clicked",order:"matched",commission_validation:"pending_validation",approval:"pending_approval",payout:"not_credited"});
  assert.equal(memberStageSummary(stages).click.label,"Klik tercatat");
  assert.equal(memberStageSummary(stages).commission_validation.label,"Menunggu validasi komisi");
  assert.equal(memberStageSummary(stages).approval.label,"Menunggu persetujuan");
  assert.equal(memberStageSummary(stages).payout.label,"Belum masuk saldo");
});

test("unknown or conflated legacy status never implies approval or payout", () => {
  const stages=normalizeMemberStages({status:"paid",click:"approved",order:"paid",commission_validation:"approved",approval:"paid",payout:"approved"});
  assert.equal(stages.click,"not_clicked");
  assert.equal(stages.order,"not_reported");
  assert.equal(stages.commission_validation,"not_received");
  assert.equal(stages.approval,"not_eligible");
  assert.equal(stages.payout,"not_credited");
});
