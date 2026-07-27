<template>
  <div class="app-shell">
    <nav class="app-nav">
      <router-link to="/">Today</router-link>
      <router-link to="/history">History</router-link>
    </nav>
    <main class="app-content">
      <router-view />
    </main>
  </div>
</template>

<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, sans-serif;
}

.app-shell {
  max-width: 480px;
  margin: 0 auto;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-nav {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  border-bottom: 1px solid #ddd;
}

.app-content {
  padding: 1rem;
  flex: 1;
}

@media (min-width: 768px) {
  .app-shell {
    max-width: 720px;
  }
}
</style>
