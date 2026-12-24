<script lang="ts">
	import { setCreditName, type ConnectionSummary } from '$lib/backend';
	import Button from '$lib/components/Button.svelte';

	/** The connection whose credit name this edits. */
	export let connection: ConnectionSummary;
	/** Display label like 'Cutievirus(patreon)'. */
	export let label: string;
	export let onsave: (() => void) | undefined = undefined;

	let value = connection.credit_name ?? '';
	let busy = false;
	let error = '';
	let saved = false;

	async function save(){
		if(busy) return;
		busy = true;
		error = '';
		saved = false;
		try{
			const result = await setCreditName(connection.key, value.trim() || null);
			value = result.credit_name ?? '';
			saved = true;
			onsave?.();
		}catch(e){
			error = e instanceof Error ? e.message : 'Could not save.';
		}
		busy = false;
	}

	function keydown(event: KeyboardEvent){
		if(event.key === 'Enter') save();
	}
</script>

<div class="credit-name-form">
	<label>
		Credit name for {label}
		<div class='credit-name-line'>
			<input
				bind:value
				maxlength="32"
				placeholder={connection.display_name ?? connection.username ?? ''}
				disabled={busy}
				on:keydown={keydown}
			/>
			<Button action={save}>Save</Button>
			{#if saved}<span class="saved">Saved.</span>{/if}
			{#if error}<span class="error">{error}</span>{/if}
		</div>
	</label>

	<p class="hint">How you're credited as a patron. Leave it empty to use your Patreon name.</p>
</div>

<style lang="scss">
	@import 'brand-colors';

	.credit-name-form{
		margin-top: scale(8px);
	}
	.credit-name-line{
		display:flex;
		margin: scale(4px) scale(16px);
	}
	label{
		display: block;
	}
	input{
		margin: scale(4px) 0;
		flex-grow:1;
		box-sizing: border-box;
		background-color: color-mix(in srgb, var(--message-window-bg), black 60%);
		border: scale(1px) solid #fff6;
		color: inherit;
		font: inherit;
	}
	.error{
		color: $error-text-color;
	}
	.hint{
		opacity: 0.7;
	}
</style>
