// OMDB API Configuration
const API_KEY = '17b963d6'; // Your OMDB API key
const API_BASE_URL = 'https://www.omdbapi.com';

// DOM Elements
const searchInput = document.getElementById('search-input');
const searchButton = document.getElementById('search-button');
const clearSearch = document.getElementById('clear-search');
const moviesGrid = document.getElementById('movies-grid');
const loadingSpinner = document.getElementById('loading-spinner');
const emptyState = document.getElementById('empty-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const retryButton = document.getElementById('retry-button');
const movieModal = document.getElementById('movie-modal');
const closeModal = document.getElementById('close-modal');
const modalBody = document.getElementById('modal-body');
const movieCounter = document.getElementById('counter-number');
const loadMoreContainer = document.getElementById('load-more-container');
const loadMoreButton = document.getElementById('load-more');
const browseTrendingButton = document.getElementById('browse-trending');
const searchExamples = document.getElementById('search-examples');
const viewCounter = document.getElementById('view-count');
const featuredMoviesGrid = document.getElementById('featured-movies');

// State
let currentSearchTerm = '';
let currentPage = 1;
let totalResults = 0;
let isLoading = false;
let currentMovies = [];
let viewedMovies = new Set();
let viewCount = 0;
let searchTimeout;
let featuredMovies = [];

// Search examples that cycle through
const searchExamplesList = [
    'Oppenheimer', 'Avengers', 'Inception', 'Interstellar',
    'The Matrix', 'Parasite', 'Pulp Fiction', 'The Dark Knight',
    'Fight Club', 'Forrest Gump', 'Gladiator', 'Titanic'
];

// Initialize the app
function init() {
    setupEventListeners();
    createParticles();
    updateSearchExamples();
    searchMovies('avengers');
    fetchFeaturedMovies();
    
    // Animate logo on load
    setTimeout(() => {
        document.querySelector('.logo').style.animation = 'bounce 1s ease';
    }, 1000);
}

// Setup all event listeners
function setupEventListeners() {
    // Search functionality
    searchButton.addEventListener('click', handleSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    
    // Typing with debounce
    searchInput.addEventListener('input', () => {
        handleSearchWithDebounce();
        clearSearch.classList.toggle('visible', searchInput.value.length > 0);
    });
    
    // Clear search
    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        clearSearch.classList.remove('visible');
        searchMovies('avengers');
    });
    
    // Browse trending button
    browseTrendingButton.addEventListener('click', () => {
        searchInput.value = '';
        searchMovies('avengers');
        scrollToMovies();
    });
    
    // Error retry button
    retryButton.addEventListener('click', () => {
        if (currentSearchTerm) {
            searchMovies(currentSearchTerm);
        } else {
            searchMovies('avengers');
        }
    });
    
    // Load more button
    loadMoreButton.addEventListener('click', loadMoreMovies);
    
    // Modal close
    closeModal.addEventListener('click', closeMovieModal);
    
    // Close modal on overlay click
    movieModal.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) {
            closeMovieModal();
        }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Focus search on Ctrl/Cmd + K
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            searchInput.focus();
        }
        
        // Close modal on Escape
        if (e.key === 'Escape' && movieModal.classList.contains('active')) {
            closeMovieModal();
        }
    });
    
    // Search example clicks
    searchExamples.addEventListener('click', (e) => {
        if (e.target.tagName === 'SPAN') {
            searchInput.value = e.target.textContent;
            handleSearch();
        }
    });
}

// Create animated background particles
function createParticles() {
    const particlesContainer = document.getElementById('particles');
    const particleCount = 50;
    
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        
        // Random properties
        const size = Math.random() * 4 + 1;
        const x = Math.random() * 100;
        const y = Math.random() * 100;
        const duration = Math.random() * 20 + 10;
        const delay = Math.random() * 10;
        
        // Apply styles
        particle.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            left: ${x}%;
            top: ${y}%;
            animation-duration: ${duration}s;
            animation-delay: -${delay}s;
            opacity: ${Math.random() * 0.3 + 0.1};
        `;
        
        particlesContainer.appendChild(particle);
    }
}

// Update search examples
function updateSearchExamples() {
    const examples = searchExamplesList
        .sort(() => Math.random() - 0.5)
        .slice(0, 4);
    
    searchExamples.innerHTML = examples
        .map(example => `<span class="search-example">${example}</span>`)
        .join(', ');
    
    // Add click handlers
    document.querySelectorAll('.search-example').forEach(span => {
        span.addEventListener('click', () => {
            searchInput.value = span.textContent;
            handleSearch();
        });
    });
}

// Handle search with debouncing
function handleSearchWithDebounce() {
    const typingIndicator = document.querySelector('.typing-indicator');
    
    if (searchTimeout) {
        clearTimeout(searchTimeout);
        typingIndicator.classList.remove('active');
    }
    
    if (searchInput.value.length > 0) {
        typingIndicator.classList.add('active');
    }
    
    searchTimeout = setTimeout(() => {
        typingIndicator.classList.remove('active');
        if (searchInput.value.length > 0) {
            handleSearch();
        }
    }, 500);
}

// Handle search
function handleSearch() {
    const searchTerm = searchInput.value.trim();
    
    if (!searchTerm) {
        searchMovies('avengers');
        return;
    }
    
    currentSearchTerm = searchTerm;
    currentPage = 1;
    searchMovies(searchTerm, 1);
}

// Search movies using OMDB API
async function searchMovies(query, page = 1, isFeatured = false) {
    if (isLoading && !isFeatured) return;
    
    try {
        if (!isFeatured) {
            showLoading();
            isLoading = true;
        }
        
        const response = await fetch(
            `${API_BASE_URL}/?apikey=${API_KEY}&s=${encodeURIComponent(query)}&page=${page}&type=movie`
        );
        
        if (!response.ok) throw new Error(`API error: ${response.status}`);
        
        const data = await response.json();
        
        if (data.Response === 'False') {
            if (!isFeatured) {
                currentMovies = [];
                displayMovies([]);
                showError(data.Error || 'No movies found. Try a different search.');
            }
        } else {
            // Get detailed information for each movie
            const detailedMovies = await getMoviesDetails(data.Search);
            
            if (page === 1) {
                currentMovies = detailedMovies;
            } else {
                currentMovies = [...currentMovies, ...detailedMovies];
            }
            
            if (!isFeatured) {
                displayMovies(currentMovies);
            } else {
                return detailedMovies;
            }
            
            totalResults = parseInt(data.totalResults) || 0;
            updateLoadMoreButton();
        }
        
        currentPage = page;
        
        if (!isFeatured) {
            hideLoading();
            isLoading = false;
        }
    } catch (error) {
        console.error('Error searching movies:', error);
        if (!isFeatured) {
            showError('Failed to search movies. Please check your internet connection.');
            hideLoading();
            isLoading = false;
        }
    }
}

// Get detailed information for each movie
async function getMoviesDetails(movies) {
    if (!movies) return [];
    
    const detailedMovies = [];
    
    // Process in batches to avoid overwhelming the API
    const batchSize = 5;
    for (let i = 0; i < movies.length; i += batchSize) {
        const batch = movies.slice(i, i + batchSize);
        const promises = batch.map(movie => 
            fetch(`${API_BASE_URL}/?apikey=${API_KEY}&i=${movie.imdbID}&plot=short`)
                .then(response => response.ok ? response.json() : null)
                .then(data => data && data.Response === 'True' ? data : null)
                .catch(error => {
                    console.error(`Error fetching details for ${movie.imdbID}:`, error);
                    return null;
                })
        );
        
        const results = await Promise.all(promises);
        detailedMovies.push(...results.filter(movie => movie !== null));
        
        // Small delay between batches
        if (i + batchSize < movies.length) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    }
    
    return detailedMovies;
}

// Display movies in the grid
function displayMovies(movies) {
    // Clear previous movies if it's the first page
    if (currentPage === 1) {
        moviesGrid.innerHTML = '';
        moviesGrid.style.opacity = '0';
    }
    
    // Hide empty and error states
    emptyState.classList.remove('active');
    errorState.classList.remove('active');
    
    if (!movies || movies.length === 0) {
        if (currentPage === 1) {
            emptyState.classList.add('active');
        }
        return;
    }
    
    // Create movie cards
    movies.forEach((movie, index) => {
        const movieCard = createMovieCard(movie, index);
        moviesGrid.appendChild(movieCard);
        
        // Add animation delay for each card
        setTimeout(() => {
            movieCard.classList.add('loaded');
        }, index * 50);
    });
    
    // Update counter
    movieCounter.textContent = currentMovies.length;
    movieCounter.style.transform = 'scale(1.2)';
    setTimeout(() => {
        movieCounter.style.transform = 'scale(1)';
    }, 300);
    
    // Fade in grid
    setTimeout(() => {
        moviesGrid.style.opacity = '1';
    }, 300);
    
    // Enhance cards with hover effects
    enhanceMovieCards();
}

// Create a movie card element
function createMovieCard(movie, index) {
    const card = document.createElement('div');
    card.className = 'movie-card';
    card.style.animationDelay = `${index * 0.05}s`;
    card.dataset.id = movie.imdbID;
    
    // Get poster path or use placeholder
    const posterPath = movie.Poster !== 'N/A' 
        ? movie.Poster
        : 'https://via.placeholder.com/500x750/1a1a2e/ffffff?text=No+Poster';
    
    // Format rating
    const rating = movie.imdbRating !== 'N/A' ? movie.imdbRating : 'N/A';
    const starRating = movie.imdbRating !== 'N/A' 
        ? getStarRating(parseFloat(movie.imdbRating)) 
        : '<i class="far fa-star"></i><i class="far fa-star"></i><i class="far fa-star"></i><i class="far fa-star"></i><i class="far fa-star"></i>';
    
    card.innerHTML = `
        <div class="movie-poster-container">
            <img src="${posterPath}" alt="${movie.Title}" class="movie-poster" loading="lazy">
            <div class="movie-rating-badge">
                ${rating !== 'N/A' ? rating : 'N/A'}
            </div>
        </div>
        <div class="movie-info">
            <h3 class="movie-title">${movie.Title}</h3>
            <div class="movie-details">
                <span class="movie-year">${movie.Year}</span>
                <div class="movie-rating">
                    <div class="rating-stars">${starRating}</div>
                </div>
            </div>
        </div>
    `;
    
    // Add click event to open modal
    card.addEventListener('click', () => {
        openMovieModal(movie);
        createRippleEffect(card);
    });
    
    return card;
}

// Create ripple effect on card click
function createRippleEffect(card) {
    const ripple = document.createElement('span');
    const rect = card.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;
    
    ripple.style.cssText = `
        position: absolute;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.3);
        transform: scale(0);
        animation: ripple 0.6s linear;
        width: ${size}px;
        height: ${size}px;
        top: ${y}px;
        left: ${x}px;
        pointer-events: none;
        z-index: 1;
    `;
    
    card.appendChild(ripple);
    
    setTimeout(() => {
        ripple.remove();
    }, 600);
}

// Get star rating representation
function getStarRating(rating) {
    const normalizedRating = rating / 2;
    const fullStars = Math.floor(normalizedRating);
    const halfStar = normalizedRating % 1 >= 0.5 ? 1 : 0;
    const emptyStars = 5 - fullStars - halfStar;
    
    let stars = '';
    
    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star"></i>';
    }
    
    if (halfStar) {
        stars += '<i class="fas fa-star-half-alt"></i>';
    }
    
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star"></i>';
    }
    
    return stars;
}

// Enhance movie cards with hover effects
function enhanceMovieCards() {
    const cards = document.querySelectorAll('.movie-card');
    
    cards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            if (window.innerWidth > 768) {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;
                
                const rotateX = (y - centerY) / 25;
                const rotateY = (centerX - x) / 25;
                
                card.style.transform = `
                    perspective(1000px) 
                    rotateX(${rotateX}deg) 
                    rotateY(${rotateY}deg) 
                    translateY(-10px)
                `;
            }
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) translateY(0)';
        });
    });
}

// Fetch featured movies
async function fetchFeaturedMovies() {
    try {
        const featuredQueries = ['avengers', 'star wars', 'marvel', 'action', 'drama', 'comedy'];
        const randomQuery = featuredQueries[Math.floor(Math.random() * featuredQueries.length)];
        
        const response = await fetch(
            `${API_BASE_URL}/?apikey=${API_KEY}&s=${randomQuery}&type=movie`
        );
        
        if (!response.ok) throw new Error('Failed to fetch featured movies');
        
        const data = await response.json();
        
        if (data.Response === 'True') {
            const detailedMovies = await getMoviesDetails(data.Search.slice(0, 6));
            displayFeaturedMovies(detailedMovies);
        }
    } catch (error) {
        console.error('Error fetching featured movies:', error);
    }
}

// Display featured movies
function displayFeaturedMovies(movies) {
    if (!movies || movies.length === 0) return;
    
    featuredMoviesGrid.innerHTML = '';
    featuredMovies = movies;
    
    movies.forEach((movie, index) => {
        const featuredCard = createFeaturedCard(movie, index);
        featuredMoviesGrid.appendChild(featuredCard);
    });
}

// Create featured movie card
function createFeaturedCard(movie, index) {
    const card = document.createElement('div');
    card.className = 'featured-card';
    card.style.animationDelay = `${index * 0.1}s`;
    
    const posterPath = movie.Poster !== 'N/A' 
        ? movie.Poster
        : 'https://via.placeholder.com/300x450/1a1a2e/ffffff?text=No+Poster';
    
    card.innerHTML = `
        <img src="${posterPath}" alt="${movie.Title}" class="featured-poster">
        <div class="featured-overlay">
            <h4>${movie.Title}</h4>
            <span>${movie.Year} • ${movie.Genre ? movie.Genre.split(',')[0] : 'Movie'}</span>
        </div>
    `;
    
    card.addEventListener('click', () => {
        openMovieModal(movie);
    });
    
    return card;
}

// Open movie modal with details
async function openMovieModal(movie) {
    try {
        // Show loading in modal
        modalBody.innerHTML = `
            <div class="modal-loading">
                <div class="modal-spinner"></div>
                <p>Loading movie details...</p>
            </div>
        `;
        
        movieModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        // Track view
        trackMovieView(movie.imdbID);
        
        // Fetch full movie details
        const response = await fetch(
            `${API_BASE_URL}/?apikey=${API_KEY}&i=${movie.imdbID}&plot=full`
        );
        
        if (!response.ok) throw new Error(`API error: ${response.status}`);
        
        const movieDetails = await response.json();
        
        if (movieDetails.Response === 'False') {
            throw new Error(movieDetails.Error);
        }
        
        // Format modal content
        renderMovieModal(movieDetails);
        
        // Add modal styles
        addModalStyles();
        
    } catch (error) {
        console.error('Error fetching movie details:', error);
        modalBody.innerHTML = `
            <div class="modal-error">
                <i class="fas fa-exclamation-triangle"></i>
                <h3>Failed to Load Details</h3>
                <p>Could not load additional movie information. Please try again.</p>
                <button id="retry-modal" class="modal-retry-btn">Retry</button>
            </div>
        `;
        
        document.getElementById('retry-modal').addEventListener('click', () => {
            openMovieModal(movie);
        });
    }
}

// Render movie modal content
function renderMovieModal(movieDetails) {
    const posterPath = movieDetails.Poster !== 'N/A' 
        ? movieDetails.Poster
        : 'https://via.placeholder.com/500x750/1a1a2e/ffffff?text=No+Poster';
    
    const backdropStyle = movieDetails.Poster !== 'N/A' 
        ? `background-image: linear-gradient(rgba(0,0,0,0.8), rgba(0,0,0,0.9)), url('${movieDetails.Poster}')`
        : '';
    
    const starRating = movieDetails.imdbRating !== 'N/A' 
        ? getStarRating(parseFloat(movieDetails.imdbRating)) 
        : '';
    
    modalBody.innerHTML = `
        <div class="modal-movie">
            <div class="modal-header" style="${backdropStyle}">
                <div class="modal-header-content">
                    <div class="modal-poster">
                        <img src="${posterPath}" alt="${movieDetails.Title}">
                    </div>
                    <div class="modal-info">
                        <h2>${movieDetails.Title} <span class="year">(${movieDetails.Year})</span></h2>
                        
                        <div class="modal-meta">
                            ${movieDetails.Rated !== 'N/A' ? `
                                <span class="rated">${movieDetails.Rated}</span>
                            ` : ''}
                            
                            ${movieDetails.Runtime !== 'N/A' ? `
                                <span class="runtime">${movieDetails.Runtime}</span>
                            ` : ''}
                            
                            ${movieDetails.Genre !== 'N/A' ? `
                                <span class="genre">${movieDetails.Genre}</span>
                            ` : ''}
                        </div>
                        
                        <div class="modal-rating">
                            ${starRating ? `
                                <div class="rating">
                                    <div class="stars">${starRating}</div>
                                    <div class="score">
                                        <span class="value">${movieDetails.imdbRating}</span>
                                        <span class="max">/10</span>
                                        <span class="votes">(${movieDetails.imdbVotes} votes)</span>
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                        
                        <div class="modal-tagline">
                            "${movieDetails.Plot !== 'N/A' ? movieDetails.Plot.substring(0, 100) + '...' : 'No description available'}"
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="modal-content-grid">
                <div class="modal-plot">
                    <h3><i class="fas fa-film"></i> Plot</h3>
                    <p>${movieDetails.Plot !== 'N/A' ? movieDetails.Plot : 'No plot available.'}</p>
                </div>
                
                <div class="modal-details">
                    <h3><i class="fas fa-info-circle"></i> Details</h3>
                    
                    ${movieDetails.Director !== 'N/A' ? `
                        <div class="detail-item">
                            <span class="label">Director:</span>
                            <span class="value">${movieDetails.Director}</span>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.Writer !== 'N/A' ? `
                        <div class="detail-item">
                            <span class="label">Writer:</span>
                            <span class="value">${movieDetails.Writer}</span>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.Actors !== 'N/A' ? `
                        <div class="detail-item">
                            <span class="label">Actors:</span>
                            <span class="value">${movieDetails.Actors}</span>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.Language !== 'N/A' ? `
                        <div class="detail-item">
                            <span class="label">Language:</span>
                            <span class="value">${movieDetails.Language}</span>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.Country !== 'N/A' ? `
                        <div class="detail-item">
                            <span class="label">Country:</span>
                            <span class="value">${movieDetails.Country}</span>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.Awards !== 'N/A' ? `
                        <div class="detail-item">
                            <span class="label">Awards:</span>
                            <span class="value">${movieDetails.Awards}</span>
                        </div>
                    ` : ''}
                </div>
                
                <div class="modal-ratings">
                    <h3><i class="fas fa-star"></i> Ratings</h3>
                    
                    ${movieDetails.Ratings && movieDetails.Ratings.length > 0 ? 
                        movieDetails.Ratings.map(rating => `
                            <div class="rating-item">
                                <span class="source">${rating.Source}</span>
                                <span class="score">${rating.Value}</span>
                            </div>
                        `).join('') 
                        : 
                        '<p class="no-ratings">No ratings available</p>'
                    }
                </div>
                
                <div class="modal-additional">
                    <h3><i class="fas fa-chart-line"></i> Additional Info</h3>
                    
                    ${movieDetails.BoxOffice !== 'N/A' ? `
                        <div class="info-item">
                            <i class="fas fa-money-bill-wave"></i>
                            <span class="label">Box Office:</span>
                            <span class="value">${movieDetails.BoxOffice}</span>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.Production !== 'N/A' ? `
                        <div class="info-item">
                            <i class="fas fa-industry"></i>
                            <span class="label">Production:</span>
                            <span class="value">${movieDetails.Production}</span>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.Website !== 'N/A' ? `
                        <div class="info-item">
                            <i class="fas fa-globe"></i>
                            <span class="label">Website:</span>
                            <a href="${movieDetails.Website}" target="_blank" class="value">Visit Website</a>
                        </div>
                    ` : ''}
                    
                    ${movieDetails.DVD !== 'N/A' ? `
                        <div class="info-item">
                            <i class="fas fa-compact-disc"></i>
                            <span class="label">DVD Release:</span>
                            <span class="value">${movieDetails.DVD}</span>
                        </div>
                    ` : ''}
                </div>
            </div>
            
            <div class="modal-footer">
                <a href="https://www.imdb.com/title/${movieDetails.imdbID}" target="_blank" class="imdb-link">
                    <i class="fab fa-imdb"></i> View on IMDb
                </a>
                <button class="close-modal-btn" id="close-modal-bottom">
                    <i class="fas fa-times"></i> Close
                </button>
            </div>
        </div>
    `;
    
    // Add event listener to close button
    document.getElementById('close-modal-bottom').addEventListener('click', closeMovieModal);
}

// Add modal styles
function addModalStyles() {
    const style = document.createElement('style');
    style.textContent = `
        .modal-loading {
            text-align: center;
            padding: 4rem;
        }
        
        .modal-spinner {
            width: 60px;
            height: 60px;
            border: 4px solid rgba(108, 99, 255, 0.2);
            border-top-color: var(--primary-color);
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin: 0 auto 1.5rem;
        }
        
        .modal-error {
            text-align: center;
            padding: 3rem;
        }
        
        .modal-error i {
            font-size: 3rem;
            color: var(--danger);
            margin-bottom: 1rem;
        }
        
        .modal-error h3 {
            color: white;
            margin-bottom: 1rem;
        }
        
        .modal-error p {
            color: var(--text-secondary);
            margin-bottom: 1.5rem;
        }
        
        .modal-retry-btn {
            padding: 0.8rem 2rem;
            background-color: var(--primary-color);
            color: white;
            border: none;
            border-radius: 50px;
            cursor: pointer;
            font-weight: 600;
            transition: var(--transition);
        }
        
        .modal-retry-btn:hover {
            background-color: var(--primary-dark);
            transform: translateY(-2px);
        }
        
        .modal-header {
            padding: 3rem;
            border-radius: 20px 20px 0 0;
            background-size: cover;
            background-position: center;
            margin-bottom: 2rem;
        }
        
        .modal-header-content {
            display: flex;
            flex-wrap: wrap;
            gap: 2rem;
            align-items: flex-start;
        }
        
        .modal-poster {
            width: 200px;
            flex-shrink: 0;
        }
        
        .modal-poster img {
            width: 100%;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
        }
        
        .modal-info {
            flex: 1;
            min-width: 300px;
        }
        
        .modal-info h2 {
            font-size: 2.2rem;
            margin-bottom: 1rem;
            color: white;
        }
        
        .modal-info .year {
            font-weight: 300;
            color: var(--text-secondary);
        }
        
        .modal-meta {
            display: flex;
            flex-wrap: wrap;
            gap: 1rem;
            align-items: center;
            margin-bottom: 1.5rem;
        }
        
        .modal-meta .rated {
            background: rgba(108, 99, 255, 0.2);
            color: var(--primary-color);
            padding: 0.3rem 1rem;
            border-radius: 4px;
            font-weight: 600;
        }
        
        .modal-meta .runtime,
        .modal-meta .genre {
            color: var(--text-secondary);
        }
        
        .modal-rating {
            margin-bottom: 1.5rem;
        }
        
        .modal-rating .rating {
            display: flex;
            align-items: center;
            gap: 1rem;
        }
        
        .modal-rating .stars {
            color: var(--warning);
            font-size: 1.2rem;
        }
        
        .modal-rating .score {
            display: flex;
            align-items: baseline;
            gap: 0.3rem;
        }
        
        .modal-rating .value {
            font-weight: 700;
            font-size: 1.5rem;
            color: white;
        }
        
        .modal-rating .max {
            color: var(--text-secondary);
        }
        
        .modal-rating .votes {
            color: var(--text-secondary);
            font-size: 0.9rem;
        }
        
        .modal-tagline {
            font-style: italic;
            color: var(--text-secondary);
            font-size: 1.1rem;
            padding-left: 1rem;
            border-left: 3px solid var(--primary-color);
        }
        
        .modal-content-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 2rem;
            margin-bottom: 2rem;
        }
        
        .modal-content-grid h3 {
            font-size: 1.3rem;
            margin-bottom: 1rem;
            color: white;
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }
        
        .modal-content-grid h3 i {
            color: var(--primary-color);
        }
        
        .modal-plot p {
            color: var(--text-secondary);
            line-height: 1.8;
        }
        
        .detail-item {
            margin-bottom: 0.8rem;
            display: flex;
        }
        
        .detail-item .label {
            font-weight: 600;
            color: var(--text-primary);
            min-width: 80px;
        }
        
        .detail-item .value {
            color: var(--text-secondary);
            flex: 1;
        }
        
        .rating-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.8rem;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 8px;
            margin-bottom: 0.5rem;
        }
        
        .rating-item .source {
            font-weight: 600;
            color: var(--text-primary);
        }
        
        .rating-item .score {
            color: var(--warning);
            font-weight: 600;
        }
        
        .no-ratings {
            color: var(--text-secondary);
            font-style: italic;
        }
        
        .info-item {
            display: flex;
            align-items: center;
            gap: 0.8rem;
            margin-bottom: 0.8rem;
            padding: 0.8rem;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 8px;
        }
        
        .info-item i {
            color: var(--primary-color);
            width: 20px;
        }
        
        .info-item .label {
            font-weight: 600;
            color: var(--text-primary);
            min-width: 100px;
        }
        
        .info-item .value {
            color: var(--text-secondary);
            flex: 1;
        }
        
        .info-item a.value {
            color: var(--primary-color);
            text-decoration: none;
        }
        
        .info-item a.value:hover {
            text-decoration: underline;
        }
        
        .modal-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-top: 2rem;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
        }
        
        .imdb-link {
            display: inline-flex;
            align-items: center;
            gap: 0.8rem;
            padding: 0.8rem 2rem;
            background: linear-gradient(135deg, #f5c518, #d4a506);
            color: #000;
            text-decoration: none;
            border-radius: 50px;
            font-weight: 600;
            transition: var(--transition);
        }
        
        .imdb-link:hover {
            transform: translateY(-3px);
            box-shadow: 0 10px 30px rgba(245, 197, 24, 0.4);
        }
        
        .close-modal-btn {
            display: inline-flex;
            align-items: center;
            gap: 0.8rem;
            padding: 0.8rem 2rem;
            background: rgba(255, 255, 255, 0.1);
            color: white;
            border: none;
            border-radius: 50px;
            font-weight: 600;
            cursor: pointer;
            transition: var(--transition);
        }
        
        .close-modal-btn:hover {
            background: rgba(255, 255, 255, 0.2);
            transform: translateY(-3px);
        }
    `;
    
    document.head.appendChild(style);
}

// Close movie modal
function closeMovieModal() {
    movieModal.classList.remove('active');
    document.body.style.overflow = 'auto';
}

// Track movie view
function trackMovieView(movieId) {
    if (!viewedMovies.has(movieId)) {
        viewedMovies.add(movieId);
        viewCount++;
        updateViewCounter();
        
        // Animate counter
        const counterElement = document.getElementById('view-count');
        counterElement.style.transform = 'scale(1.3)';
        setTimeout(() => {
            counterElement.style.transform = 'scale(1)';
        }, 300);
    }
}

// Update view counter
function updateViewCounter() {
    viewCounter.textContent = viewCount;
}

// Update load more button visibility
function updateLoadMoreButton() {
    if (currentMovies.length < totalResults && currentMovies.length > 0) {
        loadMoreContainer.classList.add('visible');
    } else {
        loadMoreContainer.classList.remove('visible');
    }
}

// Load more movies
function loadMoreMovies() {
    if (isLoading) return;
    
    currentPage++;
    if (currentSearchTerm) {
        searchMovies(currentSearchTerm, currentPage);
    } else {
        searchMovies('avengers', currentPage);
    }
    
    // Animate button
    loadMoreButton.style.transform = 'scale(0.95)';
    setTimeout(() => {
        loadMoreButton.style.transform = 'scale(1)';
    }, 300);
}

// Scroll to movies grid
function scrollToMovies() {
    moviesGrid.scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
    });
}

// Show loading spinner
function showLoading() {
    loadingSpinner.classList.add('active');
    moviesGrid.style.opacity = '0.5';
}

// Hide loading spinner
function hideLoading() {
    loadingSpinner.classList.remove('active');
    moviesGrid.style.opacity = '1';
}

// Show error state
function showError(message) {
    errorMessage.textContent = message;
    errorState.classList.add('active');
    moviesGrid.innerHTML = '';
    emptyState.classList.remove('active');
    movieCounter.textContent = '0';
    
    // Add shake animation
    errorState.style.animation = 'shake 0.5s ease-in-out';
    setTimeout(() => {
        errorState.style.animation = '';
    }, 500);
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', init);

// Add ripple effect to all interactive elements
document.addEventListener('click', function(e) {
    if (e.target.closest('.search-btn, .browse-btn, .retry-btn, .load-more-btn')) {
        const btn = e.target.closest('button');
        createRippleEffect(btn);
    }
});