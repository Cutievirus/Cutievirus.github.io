<script lang="ts">
	import { onMount } from 'svelte';
	import { supabase } from '$lib/supabase';
	import {
		claimKey,
		getMe,
		getProducts,
		type Me,
		type ProductSummary,
		type RedemptionSummary
	} from '$lib/backend';
	import Button from '$lib/components/Button.svelte';
	import Col from '$lib/components/layout/Col.svelte';
	import Row from '$lib/components/layout/Row.svelte';
	import MessageWindow from '$lib/components/MessageWindow.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import PageTitle from '$lib/components/PageTitle.svelte';

	// Presentation metadata from the itch.io pages (the old site fetched
	// this live from itch with a server API key). Price and stock come
	// from the backend; key order here is the display order.
	const catalog: Record<string, { desc: string; img: string; link: [string, string] }> = {
		mz3d: {
			desc: 'Create 3D games with RPG Maker MZ',
			img: 'https://img.itch.zone/aW1nLzQzODM0MTEucG5n/original/0EbnS2.png',
			link: ['itch.io', 'https://cutievirus.itch.io/mz3d']
		},
		mv3d: {
			desc: 'Create 3D games with RPG Maker MV',
			img: 'https://img.itch.zone/aW1nLzI3NzQ5NTMucG5n/original/s2SQzn.png',
			link: ['itch.io', 'https://cutievirus.itch.io/mv3d']
		},
		omnimove: {
			desc: 'Omnidirectional Movement',
			img: 'https://img.itch.zone/aW1nLzE3OTQwMDMwLnBuZw==/original/d8vW1l.png',
			link: ['itch.io', 'https://cutievirus.itch.io/omnimove']
		},
		'moff-game': {
			desc: 'Includes 3D Movement plugin for MZ3D & MV3D',
			img: 'https://img.itch.zone/aW1nLzExMzk2NzEyLnBuZw==/original/BCbWHD.png',
			link: ['itch.io', 'https://cutievirus.itch.io/moff-game']
		}
	};

	let products: ProductSummary[] = [];
	let me: Me | null = null;
	let error = '';
	let busy = false;
	let modals: Record<string, Modal> = {};

	onMount(async () => {
		loadProducts();
		const { data } = await supabase.auth.getSession();
		if (data.session) loadMe();
		supabase.auth.onAuthStateChange((_event, s) => {
			if (s) loadMe();
			else me = null;
		});
	});

	async function loadProducts() {
		try {
			const list = await getProducts();
			const order = Object.keys(catalog);
			products = list.sort((a, b) => {
				const ia = order.indexOf(a.name);
				const ib = order.indexOf(b.name);
				return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
			});
		} catch {
			error = 'Could not load products.';
		}
	}

	async function loadMe() {
		try {
			me = await getMe();
		} catch {
			me = null;
		}
	}

	function starmium(cents: number) {
		return (cents / 100).toFixed(2);
	}

	// me is passed explicitly: Svelte only re-runs a template
	// expression when a variable it references changes, and a
	// function reading `me` from the closure is invisible to it.
	function ownedKeys(me: Me | null, product: ProductSummary): RedemptionSummary[] {
		if (!me) return [];
		return me.redemptions.filter((r) => r.product_name === product.name);
	}

	/** The key part of an itch download URL, like the old page showed. */
	function keyLabel(redemption: RedemptionSummary) {
		const match = redemption.download_key.match(/\/download\/([\w-]+)/);
		const key = match ? match[1] : redemption.download_key;
		return key.slice(0, key.length / 2) + '…';
	}

	function ownerAvatar(me: Me | null, redemption: RedemptionSummary) {
		return me?.connections.find((c) => c.key === redemption.primary_key)?.avatar_url ?? null;
	}

	function canClaim(product: ProductSummary) {
		return !!me && (me.is_admin || me.starmium >= product.starmium_price);
	}

	async function claim(product: ProductSummary) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await claimKey(product.name);
			modals[product.name]?.close();
			await Promise.all([loadMe(), loadProducts()]);
		} catch (e) {
			error = e instanceof Error ? e.message : 'Claim failed.';
			modals[product.name]?.close();
		}
		busy = false;
	}
</script>

<div>
	<MessageWindow wide>
		<PageTitle title="Download Keys" />
		{#if error}
			<p class="error">{error}</p>
		{/if}
		{#if me}
			<p>
				Available Starmium: ☆{starmium(me.starmium)}
			</p>
		{/if}
	</MessageWindow>
	<div class="products">
		{#each products as product}
			{@const meta = catalog[product.name]}
			<div class="product">
				<MessageWindow>
					<Row wrap>
						{#if meta?.img}<img src={meta.img} alt="" data-radius="2" />{/if}
						<Col grow flex="50%">
							<div class="product-title">
								{product.title}
								{#if meta?.link}<a class="store-page" href={meta.link[1]}>{meta.link[0]}</a>{/if}
							</div>
							<div class="product-body">
								{meta?.desc ?? ''}
							</div>
							{#if ownedKeys(me, product).length > 0}
								<div class="download-keys">
									{#each ownedKeys(me, product) as redemption}
										<div class="download-key">
											<a href={redemption.download_key}>
												{#if ownerAvatar(me, redemption)}
													<img src={ownerAvatar(me, redemption)} alt="" data-radius="2" />
												{/if}
												{keyLabel(redemption)}
											</a>
											<div class="_">_</div>
										</div>
									{/each}
								</div>
							{/if}
							<hr />
							<div class="product-footer">
								<Row>
									<div class="spacer"></div>
									<div class="claim">
										{#if product.stock > 0}
											{#if canClaim(product) && me}
												<Modal bind:this={modals[product.name]}>
													<Button small slot="open" class="modal-button">
														Claim Download Key ☆{starmium(product.starmium_price)}
													</Button>
													<div class="claim-modal">
														{#if meta?.img}<img src={meta.img} alt="" data-radius="2" />{/if}
														<p>
															Claim Download Key for {product.title}?
														</p>
														{#if me.is_admin}
															<p>Admin claim — no starmium spent.</p>
														{:else}
															<p>
																☆{starmium(me.starmium)} ➡ ☆{starmium(me.starmium - product.starmium_price)}
															</p>
														{/if}
														<p class="claim-button">
															<Button action={() => claim(product)} disabled={busy}>Claim</Button>
														</p>
													</div>
												</Modal>
											{:else}
												☆{starmium(product.starmium_price)}
												{#if me}<small>(Not Enough Starmium)</small>{/if}
											{/if}
										{:else}
											☆{starmium(product.starmium_price)} <small>(Out of Stock)</small>
										{/if}
									</div>
									<small class="stock">×{product.stock}</small>
								</Row>
							</div>
						</Col>
					</Row>
				</MessageWindow>
			</div>
		{/each}
	</div>
</div>

<style lang="scss">
	@import './productStyles.scss';

	.error {
		color: $error-text-color;
	}
	.claim-modal {
		padding: scale(2px) scale(10px);
	}
	.claim-modal img {
		float: left;
	}
	.claim-modal p:first-of-type {
		margin-top: 0;
	}
	.claim-button {
		text-align: center;
	}

	.stock {
		margin-left: scale(4px);
	}
	.product-footer {
		line-height: scale(20px);
	}
	.download-keys {
		position: relative;
	}
	.download-key a {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		display: block;
		width: 100%;
		position: absolute;
		@include font10;
		text-indent: scale(10px);
	}
	.download-key a img {
		width: scale(12px);
		height: scale(12px);
		margin: 0;
		vertical-align: middle;
	}
	.download-key a::after {
		display: none;
	}
	.download-key ._ {
		visibility: hidden;
	}
</style>
