<template>
  <div class="mb-12 flex flex-col items-center">
    <!-- One reveal group: the composable batches siblings, so the heading and
         description cascade together instead of triggering separately. -->
    <div data-reveal class="flex flex-col items-center">
      <h1 class="text-5xl sm:text-6xl md:text-8xl leading-[1.2] font-[antonio] uppercase font-bold">
        {{ title }}
      </h1>
      <p v-if="description" class="text-2xl font-bold text-center mt-4">
        {{ description }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps({
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  }
})
</script>
