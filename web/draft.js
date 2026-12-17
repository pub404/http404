export const emptyRow = () => ({ enabled: true, key: "", value: "" });

export const emptyDraft = () => ({
  method: "GET",
  url: "",
  rows: { params: [emptyRow()], headers: [emptyRow()] },
  auth: { bearer: "", username: "", password: "" },
  authType: "none",
  bodyType: "none",
  body: "",
});
