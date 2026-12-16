function createSnow() {
    const container = document.createElement('div');
    container.className = 'snow-container';
    document.body.appendChild(container);
    for (let i = 0; i < 50; i++) {
        const snowflake = document.createElement('div');
        snowflake.className = 'snowflake';
        snowflake.innerText = '❄';
        snowflake.style.left = Math.random() * 100 + '%';
        snowflake.style.animationDuration = (Math.random() * 5 + 5) + 's';
        snowflake.style.animationDelay = Math.random() * 5 + 's';
        snowflake.style.fontSize = (Math.random() * 1.5 + 0.5) + 'em';
        snowflake.style.opacity = Math.random() * 0.8 + 0.2;
        container.appendChild(snowflake);
    }
}
window.addEventListener('DOMContentLoaded', createSnow);
