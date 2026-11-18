"use strict";

const API_BASE = "http://localhost:3000/api/";
const UPLOAD_BASE = "http://localhost:3000";

const $ = (selector) => document.querySelector(selector);

const elements = {
  notification: $("#notification"),
  totalProducts: $("#totalProducts"),
  totalCategories: $("#totalCategories"),
  discountProducts: $("#discountProducts"),
  navCount: $("#navCount"),
  search: $("#search"),
  categoryFilter: $("#categoryFilter"),
  listState: $("#listState"),
  tableWrap: $("#tableWrap"),
  productsBody: $("#productsBody"),
  listCount: $("#listCount"),
  productDialog: $("#productDialog"),
  productForm: $("#productForm"),
  dialogTitle: $("#dialogTitle"),
  formError: $("#formError"),
  imageFile: $("#imageFile"),
  imagePreview: $("#imagePreview"),
  saveProduct: $("#saveProduct"),
  deleteDialog: $("#deleteDialog"),
  deleteProductName: $("#deleteProductName"),
  deleteError: $("#deleteError"),
  confirmDelete: $("#confirmDelete")
};

let products = [];
let editingId = null;
let deletingId = null;
let previewObjectUrl = null;



function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function imageUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${UPLOAD_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}

function showNotice(message, isError = false) {
  elements.notification.textContent = message;
  elements.notification.classList.toggle("error", isError);
  elements.notification.hidden = false;
}

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
}

function clearFormError() {
  elements.formError.textContent = "";
  elements.formError.hidden = true;
}

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message = data?.error || data?.erro || data?.mensagem || `Erro HTTP ${response.status}`;
    throw new Error(message);
  }
  return data;
}

function parsePrice(value) {
  const number = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(number) ? number : 0;
}

function formatPrice(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(number);
}

function updateStats(items) {
  const categories = new Set(items.map((p) => p.category).filter(Boolean));
  const discounts = items.filter((p) => parsePrice(p.price) < parsePrice(p.oldPrice)).length;

  elements.totalProducts.textContent = items.length;
  elements.totalCategories.textContent = categories.size;
  elements.discountProducts.textContent = discounts;
  elements.navCount.textContent = items.length;
}

function updateCategoryFilter(items) {
  const selected = elements.categoryFilter.value;
  const categories = [...new Set(items.map((p) => p.category).filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b), "pt-BR"));

  elements.categoryFilter.innerHTML =
    '<option value="">Todas as categorias</option>' +
    categories.map((category) =>
      `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`
    ).join("");

  if (categories.includes(selected)) elements.categoryFilter.value = selected;
}

function renderProducts() {
  const query = elements.search.value.trim().toLocaleLowerCase("pt-BR");
  const category = elements.categoryFilter.value;

  const visible = products.filter((product) => {
    const text = [
      product.id, product.name, product.category, product.categoryLabel, product.unit, product.badge
    ].join(" ").toLocaleLowerCase("pt-BR");

    return (!query || text.includes(query)) &&
      (!category || String(product.category ?? "") === category);
  });

  elements.productsBody.innerHTML = visible.map((product) => {
    const image = imageUrl(product.image);
    const imageMarkup = image
      ? `<img class="thumbnail" src="${escapeHtml(image)}" alt="" loading="lazy">`
      : '<span class="image-placeholder">Sem imagem</span>';

    return `
      <tr>
        <td>
          <div class="product-cell">
            ${imageMarkup}
            <div>
              <span class="product-name">${escapeHtml(product.name || "Sem nome")}</span>
              <span class="product-id">ID: ${escapeHtml(product.id)}</span>
            </div>
          </div>
        </td>
        <td><span class="category-pill">${escapeHtml(product.categoryLabel || product.category || "—")}</span></td>
        <td>${escapeHtml(product.unit || "—")}</td>
        <td class="price">${formatPrice(product.price)}</td>
        <td class="old-price">${formatPrice(product.oldPrice)}</td>
        <td>${escapeHtml(product.badge || "—")}</td>
        <td>
          <div class="row-actions">
            <button class="action" type="button" data-action="edit" data-id="${escapeHtml(product.id)}">Editar</button>
            <button class="action delete" type="button" data-action="delete" data-id="${escapeHtml(product.id)}">Excluir</button>
          </div>
        </td>
      </tr>`;
  }).join("");

  elements.listState.hidden = visible.length > 0;
  elements.tableWrap.hidden = visible.length === 0;

  if (visible.length === 0) {
    elements.listState.innerHTML = products.length
      ? "<h3>Nenhum produto encontrado</h3><p>Altere os filtros ou a busca.</p>"
      : "<h3>Nenhum produto cadastrado</h3><p>Use “Novo produto” para adicionar o primeiro item.</p>";
  }

  elements.listCount.textContent = `Exibindo ${visible.length} de ${products.length} produto(s).`;
}

async function loadProducts() {
  elements.listState.textContent = "Carregando produtos...";
  elements.listState.hidden = false;
  elements.tableWrap.hidden = true;

  try {
    const result = await request(`${API_BASE}produto/listar`);
    if (!Array.isArray(result)) throw new Error("A resposta da API não contém uma lista de produtos.");

    products = result;
    updateStats(products);
    updateCategoryFilter(products);
    renderProducts();
  } catch (error) {
    elements.listState.innerHTML = `<h3>Não foi possível carregar os produtos</h3><p>${escapeHtml(error.message)}</p>`;
    elements.listCount.textContent = "Falha ao carregar a lista.";
  }
}

function setPreview(file) {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }

  if (!file) {
    elements.imagePreview.textContent = "Sem imagem";
    return;
  }

  previewObjectUrl = URL.createObjectURL(file);

  const img = document.createElement("img");

  img.src = previewObjectUrl;
  img.alt = "Pré-visualização da imagem selecionada";

  elements.imagePreview.replaceChildren(img);
}

function openCreateDialog() {
  editingId = null;
  elements.productForm.reset();

  clearFormError();
  setPreview(null);
  elements.imageFile.required = true;

  $("#imageHelp").textContent = "Selecione uma imagem para cadastrar o produto. A imagem é obrigatória.";

  elements.dialogTitle.textContent = "Novo produto";
  elements.saveProduct.textContent = "Cadastrar produto";
  elements.productDialog.showModal();
}

function openEditDialog(product) {
    editingId = product.id;
    elements.productForm.reset();

    clearFormError();
    setPreview(null);

    $("#name").value = product.name ?? "";
    $("#category").value = product.category ?? "";
    $("#categoryLabel").value = product.categoryLabel ?? "";
    $("#unit").value = product.unit ?? "";
    $("#badge").value = product.badge ?? "";
    $("#price").value = product.price ?? "";
    $("#oldPrice").value = product.oldPrice ?? "";

    // Na atualização, a imagem não é obrigatória.
    elements.imageFile.required = false;

    $("#imageHelp").textContent = "A imagem atual será mantida se nenhuma nova imagem for selecionada.";

    elements.dialogTitle.textContent = "Atualizar produto";
    elements.saveProduct.textContent = "Salvar alterações";

    // Exibe a imagem atualmente cadastrada.
    if (product.image) {
        const image = new Image();

        image.alt = "Imagem atual do produto";
        image.src = imageUrl(product.image);
        image.onerror = () => {
            elements.imagePreview.textContent = "Imagem indisponível";
        };

        elements.imagePreview.replaceChildren(image);
    } else {
        elements.imagePreview.textContent = "Sem imagem";
    }

    elements.productDialog.showModal();
}

function closeProductDialog() {
    elements.productDialog.close();

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }

    elements.productForm.reset();
    elements.imagePreview.textContent = "Sem imagem";
    elements.imageFile.required = false;

    clearFormError();

    editingId = null;
}

 function validateImage(file) {
    if (!file) {
        return "Selecione uma imagem.";
    }

    const allowed = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowed.includes(file.type)) {
        return "Formato inválido. Use JPG, PNG ou WEBP.";
    }

    if (file.size > 5 * 1024 * 1024) {
        return "A imagem deve ter no máximo 5 MB.";
    }

    return "";
}

async function saveProduct(event) {
    event.preventDefault();

    clearFormError();

    const isEditing = editingId !== null;

    const file = elements.imageFile.files[0];

    // No cadastro, a imagem é obrigatória.
    if (!isEditing && !file) {
        showFormError("Selecione uma imagem para cadastrar o produto.");
        return;
    }

    // Se houver uma imagem selecionada, valida o arquivo.
    if (file) {
        const imageError = validateImage(file);

        if (imageError) {
            showFormError(imageError);
            return;
        }
    }

    const formData = new FormData(elements.productForm);

    // Não envia um arquivo vazio.
    if (!file) {
        formData.delete("image");
    }

    const productId = editingId;

    const url = !isEditing
        ? `${API_BASE}produto/cadastrar`
        : `${API_BASE}produto/atualizar/${encodeURIComponent(productId)}`;

    elements.saveProduct.disabled = true;

    try {
        await request(url, {
            method: "POST",
            body: formData
        });

        closeProductDialog();

        showNotice(
            isEditing
                ? "Produto atualizado com sucesso."
                : "Produto cadastrado com sucesso."
        );

        editingId = null;

        await loadProducts();

    } catch (error) {
        showFormError(error.message);

    } finally {
        elements.saveProduct.disabled = false;
    }
}

function openDeleteDialog(product) {
  deletingId = product.id;
  elements.deleteProductName.textContent = product.name || "este produto";
  elements.deleteError.hidden = true;
  elements.deleteDialog.showModal();
}

async function deleteProduct() {
  if (deletingId === null) return;

  elements.confirmDelete.disabled = true;
  try {
    await request(`${API_BASE}produto/apagar/${encodeURIComponent(deletingId)}`, {
      method: "POST"
    });
    elements.deleteDialog.close();
    showNotice("Produto removido com sucesso.");
    deletingId = null;
    await loadProducts();
  } catch (error) {
    elements.deleteError.textContent = error.message;
    elements.deleteError.hidden = false;
  } finally {
    elements.confirmDelete.disabled = false;
  }
}

$("#newProduct").addEventListener("click", openCreateDialog);
$("#reload").addEventListener("click", loadProducts);
$("#closeProduct").addEventListener("click", closeProductDialog);
$("#cancelProduct").addEventListener("click", closeProductDialog);
elements.productForm.addEventListener("submit", saveProduct);

elements.imageFile.addEventListener("change", () => {
  const file = elements.imageFile.files[0];

  if (!file) {
    return;
  }

  const error = validateImage(file);

  if (error) {
    elements.imageFile.value = "";
    setPreview(null);
    showFormError(error);
    return;
  }

  clearFormError();
  setPreview(file);
});

elements.productsBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const product = products.find((item) => String(item.id) === button.dataset.id);
  if (!product) return;

  if (button.dataset.action === "edit") openEditDialog(product);
  if (button.dataset.action === "delete") openDeleteDialog(product);
});

$("#closeDelete").addEventListener("click", () => elements.deleteDialog.close());
$("#cancelDelete").addEventListener("click", () => elements.deleteDialog.close());
elements.confirmDelete.addEventListener("click", deleteProduct);
elements.search.addEventListener("input", renderProducts);
elements.categoryFilter.addEventListener("change", renderProducts);

loadProducts();