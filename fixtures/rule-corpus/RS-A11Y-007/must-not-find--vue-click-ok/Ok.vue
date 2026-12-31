<template>
  <button @click="go">Go</button>
  <div role="button" tabindex="0" @click="go" @keydown.enter="go">Go</div>
</template>
