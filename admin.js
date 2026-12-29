(() => {
  "use strict";

  const loginPanel = document.getElementById("login-panel");
  const loginForm = document.getElementById("login-form");
  const loginMessage = document.getElementById("login-message");
  const adminPanel = document.getElementById("admin-panel");
  const adminMessage = document.getElementById("admin-message");
  const subjectSelect = document.getElementById("subject-select");
  const unitSelect = document.getElementById("unit-select");
  const sourceType = document.getElementById("source-type");
  const pdfSource = document.getElementById("pdf-source");
  const urlSource = document.getElementById("url-source");
  const textSource = document.getElementById("text-source");
  const generatedWrap = document.getElementById("generated-wrap");
  const generatedQuestions = document.getElementById("generated-questions");
  const savedSubjectSelect = document.getElementById("saved-subject-select");
  const savedUnitSelect = document.getElementById("saved-unit-select");
  const savedQuestions = document.getElementById("saved-questions");
  const savedEmpty = document.getElementById("saved-empty");
  let catalog = [];
  let questionRecords = [];
  let generatedSection = null;

  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: "same-origin", ...options });
    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = {};
      }
    }
    if (!response.ok) {
      throw new Error(data.error || `Request failed with status ${response.status}.`);
    }
    return data;
  }

  function setMessage(element, text, isError = false) {
    element.textContent = text;
    element.classList.toggle("is-error", isError);
    element.hidden = !text;
  }

  function selectedSubject(select) {
    return catalog.find((subject) => subject.id === select.value);
  }

  function fillSubjectSelect(select) {
    select.textContent = "";
    catalog.forEach((subject) => {
      const option = document.createElement("option");
      option.value = subject.id;
      option.textContent = subject.name;
      select.appendChild(option);
    });
  }

  function fillUnitSelect(select, subjectSelectElement, allowAll) {
    const subject = selectedSubject(subjectSelectElement);
    select.textContent = "";
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = subject?.units.length
      ? (allowAll ? "All units" : "Choose a unit")
      : "Main section";
    select.appendChild(placeholder);
    (subject?.units || []).forEach((unit) => {
      const option = document.createElement("option");
      option.value = unit.id;
      option.textContent = unit.name;
      select.appendChild(option);
    });
    if (!subject?.units.length) select.value = "";
  }

  function showAdmin() {
    loginPanel.hidden = true;
    adminPanel.hidden = false;
    setMessage(loginMessage, "");
  }

  function showLogin() {
    adminPanel.hidden = true;
    loginPanel.hidden = false;
  }

  function clearGeneratedQuestions() {
    generatedSection = null;
    generatedWrap.hidden = true;
  }

  async function loadCatalog() {
    catalog = await request("/api/admin/catalog");
    fillSubjectSelect(subjectSelect);
    fillSubjectSelect(savedSubjectSelect);
    fillUnitSelect(unitSelect, subjectSelect, false);
    fillUnitSelect(savedUnitSelect, savedSubjectSelect, true);
  }

  async function loadSavedQuestions() {
    questionRecords = await request("/api/admin/questions");
    renderSavedQuestions();
  }

  function renderSavedQuestions() {
    const subjectId = savedSubjectSelect.value;
    const unitId = savedUnitSelect.value;
    const filtered = questionRecords.filter((record) => (
      record.subjectId === subjectId && (!unitId || record.unitId === unitId)
    ));
    savedQuestions.textContent = "";
    savedEmpty.hidden = filtered.length > 0;
    filtered.forEach((record) => {
      const card = document.createElement("article");
      card.className = "admin-question-card";
      const title = document.createElement("h3");
      title.textContent = record.question;
      const options = document.createElement("ol");
      options.className = "admin-option-list";
      record.options.forEach((option, index) => {
        const item = document.createElement("li");
        item.textContent = `${String.fromCharCode(65 + index)}. ${option}${index === record.answerIndex ? " (answer)" : ""}`;
        options.appendChild(item);
      });
      const explanation = document.createElement("p");
      explanation.textContent = record.explanation;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary-btn admin-delete-button";
      remove.dataset.questionId = record.id;
      remove.textContent = "Delete";
      card.append(title, options, explanation, remove);
      savedQuestions.appendChild(card);
    });
  }

  function readSourceForm() {
    const subjectId = subjectSelect.value;
    const unitId = unitSelect.value;
    const subject = selectedSubject(subjectSelect);
    if (subject?.units.length && !unitId) {
      throw new Error("Choose a unit before generating questions.");
    }

    const formData = new FormData();
    formData.append("subjectId", subjectId);
    formData.append("unitId", unitId);
    formData.append("count", document.getElementById("question-count").value);

    if (sourceType.value === "pdf") {
      const file = document.getElementById("source-pdf").files[0];
      if (!file) throw new Error("Choose a PDF file first.");
      formData.append("pdf", file);
    } else if (sourceType.value === "url") {
      const url = document.getElementById("source-url").value.trim();
      if (!url) throw new Error("Enter a public web page URL first.");
      formData.append("sourceType", "url");
      formData.append("sourceUrl", url);
    } else {
      const text = document.getElementById("source-text").value.trim();
      if (!text) throw new Error("Paste source text first.");
      formData.append("sourceType", "text");
      formData.append("text", text);
    }
    return formData;
  }

  document.getElementById("source-type").addEventListener("change", () => {
    pdfSource.hidden = sourceType.value !== "pdf";
    urlSource.hidden = sourceType.value !== "url";
    textSource.hidden = sourceType.value !== "text";
    clearGeneratedQuestions();
    setMessage(adminMessage, "");
  });

  subjectSelect.addEventListener("change", () => {
    fillUnitSelect(unitSelect, subjectSelect, false);
    clearGeneratedQuestions();
  });
  unitSelect.addEventListener("change", clearGeneratedQuestions);
  savedSubjectSelect.addEventListener("change", () => {
    fillUnitSelect(savedUnitSelect, savedSubjectSelect, true);
    renderSavedQuestions();
  });
  savedUnitSelect.addEventListener("change", renderSavedQuestions);

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(loginMessage, "");
    try {
      await request("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: document.getElementById("admin-password").value })
      });
      document.getElementById("admin-password").value = "";
      await loadCatalog();
      showAdmin();
      await loadSavedQuestions();
    } catch (error) {
      setMessage(adminPanel.hidden ? loginMessage : adminMessage, error.message, true);
    }
  });

  document.getElementById("logout-button").addEventListener("click", async () => {
    try {
      await request("/api/admin/logout", { method: "POST" });
      showLogin();
    } catch (error) {
      setMessage(adminMessage, error.message, true);
    }
  });

  document.getElementById("generate-button").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    setMessage(adminMessage, "Generating questions…");
    clearGeneratedQuestions();
    subjectSelect.disabled = true;
    unitSelect.disabled = true;
    sourceType.disabled = true;
    try {
      const source = readSourceForm();
      const section = { subjectId: subjectSelect.value, unitId: unitSelect.value || null };
      const result = await request("/api/admin/generate", { method: "POST", body: source });
      generatedQuestions.value = JSON.stringify(result.questions, null, 2);
      generatedSection = section;
      generatedWrap.hidden = false;
      setMessage(adminMessage, `${result.questions.length} questions generated. Review them before saving.`);
    } catch (error) {
      setMessage(adminMessage, error.message, true);
    } finally {
      button.disabled = false;
      subjectSelect.disabled = false;
      unitSelect.disabled = false;
      sourceType.disabled = false;
    }
  });

  document.getElementById("save-questions-button").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      if (!generatedSection) throw new Error("Generate questions for a section before saving.");
      const questions = JSON.parse(generatedQuestions.value);
      if (!Array.isArray(questions)) throw new Error("The edited content must be a JSON array of questions.");
      const result = await request("/api/admin/questions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subjectId: generatedSection.subjectId,
          unitId: generatedSection.unitId,
          questions
        })
      });
      questionRecords = [...questionRecords, ...result.questions];
      savedSubjectSelect.value = generatedSection.subjectId;
      fillUnitSelect(savedUnitSelect, savedSubjectSelect, true);
      savedUnitSelect.value = generatedSection.unitId || "";
      clearGeneratedQuestions();
      renderSavedQuestions();
      setMessage(adminMessage, `${result.questions.length} questions saved to the selected section.`);
    } catch (error) {
      setMessage(adminMessage, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  savedQuestions.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-question-id]");
    if (!button) return;
    button.disabled = true;
    try {
      await request(`/api/admin/questions/${encodeURIComponent(button.dataset.questionId)}`, { method: "DELETE" });
      questionRecords = questionRecords.filter((question) => question.id !== button.dataset.questionId);
      renderSavedQuestions();
      setMessage(adminMessage, "Question deleted.");
    } catch (error) {
      button.disabled = false;
      setMessage(adminMessage, error.message, true);
    }
  });

  async function initialize() {
    try {
      const session = await request("/api/admin/session");
      if (!session.authenticated) return;
      await loadCatalog();
      showAdmin();
      await loadSavedQuestions();
    } catch (error) {
      setMessage(adminPanel.hidden ? loginMessage : adminMessage, `Admin service unavailable: ${error.message}`, true);
    }
  }

  initialize();
})();
