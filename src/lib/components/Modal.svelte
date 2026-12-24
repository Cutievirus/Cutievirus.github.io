<script lang="ts">
    import { browser } from "$app/environment";
    import MessageWindow from "./MessageWindow.svelte";
    import { keyboardClick } from "./componentBehaviors";

    let dialog: HTMLDialogElement;
    function openModal() {
        dialog.showModal();
    }
    function closeModal() {
        dialog.close();
    }
    /** Close from outside via bind:this. */
    export function close() {
        dialog?.close();
    }
    function doNothing(){
        //do nothing
    }
</script>

{#if browser}
    <span class="open-button" on:click={openModal} on:keydown={keyboardClick} role="button" tabindex="0">
        <slot name="open" />
    </span>
    <!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
    <dialog bind:this={dialog} on:click={closeModal} on:keydown={keyboardClick}>
        <!-- svelte-ignore a11y-no-static-element-interactions -->
        <div class="modal" on:click|stopPropagation={doNothing} on:keydown|stopPropagation={doNothing}>
            <MessageWindow>
            <span class="close-button" on:click={closeModal} on:keydown={keyboardClick} role="button" tabindex="0">✕</span>
            <slot />
            </MessageWindow>
        </div>
    </dialog>
{:else}
    {@const id = crypto.randomUUID()}
    <span class="fake-modal">
        <label class="open-button">
            <input type="checkbox" role="button">
            <slot name="open" />
        </label>
        <div class="backdrop" tabindex="-1">
            <label for={id} class="close-layer"></label>
            <div class="modal" tabindex="-1">
                <MessageWindow>
                <label class="close-button">
                    <input id="{id}" type="checkbox" role="button">
                    <span>✕</span>
                </label>
                <slot />
                </MessageWindow>
            </div>
        </div>
    </span>
{/if}

<style lang="scss">

    dialog::backdrop, div.backdrop {
        background-color: rgba(0,0,0,0.1);
        backdrop-filter: blur(0.05em);
        z-index: 1;
    }
    dialog{
        background-color: transparent;
        border: none;
        outline: none;
        color:inherit;
    }
    div.modal{
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        //border: 1px solid $separator-color;
        border-radius: 5px;
        //background-color: $content-background-color;
        z-index: 100;
        overflow-y:auto;
        max-height: 100%;
    }

    .open-button, .close-button{
        cursor:pointer;
    }

    .close-button{
        right:1em;
        position: absolute;
        width: 1lh;
        text-align: center;
    }
    .close-button+:global(*){
        margin-right:1em;
    }

    .fake-modal{
        & .open-button{
            position: relative;
        }
        & .open-button, & .close-button{
            display: inline;
            &:focus-within{
                //outline: 2px solid $accent-color;
                border-radius: 3px;
            }
            & input[type="checkbox"]{
                cursor:pointer;
                opacity: 0;
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
            }
        }
        & div.backdrop{
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            & .close-layer{
                position: fixed;
                top: 0;
                left: 0;
                width: 100vw;
                height: 100vh;
                z-index: 99;
            }

        }
        
        &:not(:has(.open-button input:focus)):not(:has(div.backdrop:focus-within)) div.backdrop{
            opacity: 0;
            pointer-events: none;
        }
        & label.open-button:has(input:checked)+div.backdrop:has(label.close-button input:not(:checked)),
        & label.open-button:has(input:not(:checked))+div.backdrop:has(label.close-button input:checked){
            display: block;
        }
    }
</style>