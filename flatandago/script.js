const baseURL = "http://localhost:3000";
const filmsListEl = document.getElementById("films");
const posterEl = document.getElementById("poster");
const titleEl = document.getElementById("title");
const runtimeEl = document.getElementById("runtime");
const showtimeEl = document.getElementById("showtime");
const availableEl = document.getElementById("available");
const descriptionEl = document.getElementById("description");
const buyBtn = document.getElementById("buyBtn");

let films = [];
let currentFilm = null;

document.addEventListener("DOMContentLoaded", init);

function init() {
  Promise.all([fetchFilms(), fetchFilmById(1)]).catch(err => console.error("Initialization error:", err));
  filmsListEl.addEventListener("click", onFilmsListClick);
  buyBtn.addEventListener("click", onBuyTicket);
}

async function fetchFilms() {
  const res = await fetch(`${baseURL}/films`);
  if (!res.ok) throw new Error("Failed to fetch films");
  films = await res.json();
  renderFilmsList();
}

async function fetchFilmById(id) {
  const res = await fetch(`${baseURL}/films/${id}`);
  if (!res.ok) throw new Error("Failed to fetch film");
  const film = await res.json();
  showFilmDetails(film);
  return film;
}

function renderFilmsList() {
  filmsListEl.innerHTML = "";
  films.forEach(film => {
    const li = document.createElement("li");
    li.className = "film-item";
    if (availableTickets(film) === 0) li.classList.add("sold-out");
    li.dataset.id = film.id;
    li.innerHTML = `
      <span class="film-title">${escapeHtml(film.title)}</span>
      <div>
        <button class="delete-btn" data-id="${film.id}" title="Delete">Delete</button>
      </div>
    `;
    filmsListEl.appendChild(li);
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function onFilmsListClick(e) {
  const deleteBtn = e.target.closest(".delete-btn");
  if (deleteBtn) {
    deleteFilm(deleteBtn.dataset.id);
    return;
  }
  const item = e.target.closest(".film-item");
  if (!item) return;
  const id = item.dataset.id;
  if (!id) return;
  fetchFilmById(id).catch(err => console.error(err));
}

function showFilmDetails(film) {
  currentFilm = film;
  posterEl.src = film.poster || "";
  posterEl.alt = film.title;
  titleEl.textContent = film.title;
  runtimeEl.textContent = `Runtime: ${film.runtime} minutes`;
  showtimeEl.textContent = `Showtime: ${film.showtime}`;
  descriptionEl.textContent = film.description;
  updateAvailableAndBuyState();
  const idx = films.findIndex(f => String(f.id) === String(film.id));
  if (idx >= 0) films[idx] = film;
  else films.push(film);
  renderFilmsList();
}

function availableTickets(film) {
  const capacity = Number(film.capacity) || 0;
  const sold = Number(film.tickets_sold) || 0;
  return Math.max(0, capacity - sold);
}

function updateAvailableAndBuyState() {
  if (!currentFilm) return;
  const available = availableTickets(currentFilm);
  availableEl.textContent = `Available Tickets: ${available}`;
  if (available <= 0) {
    buyBtn.textContent = "Sold Out";
    buyBtn.disabled = true;
  } else {
    buyBtn.textContent = "Buy Ticket";
    buyBtn.disabled = false;
  }
}

async function onBuyTicket() {
  if (!currentFilm) return;
  const available = availableTickets(currentFilm);
  if (available <= 0) {
    updateAvailableAndBuyState();
    return;
  }
  const newSold = Number(currentFilm.tickets_sold || 0) + 1;
  try {
    const patchRes = await fetch(`${baseURL}/films/${currentFilm.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tickets_sold: newSold })
    });
    if (!patchRes.ok) throw new Error("Failed to update tickets");
    const updatedFilm = await patchRes.json();
    const postRes = await fetch(`${baseURL}/tickets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        film_id: String(currentFilm.id),
        number_of_tickets: 1
      })
    });
    if (!postRes.ok) throw new Error("Failed to record ticket purchase");
    await postRes.json();
    showFilmDetails(updatedFilm);
  } catch (err) {
    console.error(err);
    alert("There was a problem completing the purchase. Try again.");
  }
}

async function deleteFilm(id) {
  if (!confirm("Delete this film? This action cannot be undone.")) return;
  try {
    const res = await fetch(`${baseURL}/films/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Failed to delete film");
    films = films.filter(f => String(f.id) !== String(id));
    renderFilmsList();
    if (currentFilm && String(currentFilm.id) === String(id)) {
      if (films.length > 0) {
        fetchFilmById(films[0].id);
      } else {
        clearDetails();
      }
    }
  } catch (err) {
    console.error(err);
    alert("Failed to delete film.");
  }
}

function clearDetails() {
  currentFilm = null;
  posterEl.src = "";
  titleEl.textContent = "";
  runtimeEl.textContent = "";
  showtimeEl.textContent = "";
  availableEl.textContent = "";
  descriptionEl.textContent = "";
  buyBtn.disabled = true;
  buyBtn.textContent = "Buy Ticket";
}
