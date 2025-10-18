<script lang="ts">
    import '../app.css';                     // ⬅️ this brings Tailwind back
import { useRegisterSW } from 'virtual:pwa-register/svelte';

  const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW();

  let showSWBanner = false;
  $: showSWBanner = $offlineReady || $needRefresh;

  function doUpdate() {
    // skipWaiting + reload to apply the new version immediately
    updateServiceWorker(true);
  }
</script>

<slot />

{#if showSWBanner}
  <div class="fixed bottom-4 left-0 right-0 mx-auto w-fit rounded-lg border bg-white/90 px-4 py-2 text-sm shadow">
    {#if $offlineReady}<span>App is ready to work offline.</span>{/if}
    {#if $needRefresh}
      <span> A new version is available. </span>
      <button class="ml-2 rounded border px-2 py-0.5" on:click={doUpdate}>Update</button>
    {/if}
  </div>
{/if}