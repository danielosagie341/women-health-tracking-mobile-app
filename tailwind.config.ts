/** @type {import('tailwindcss').Config} */
module.exports = {
    // NOTE: Update this to include the paths to all of your component files.
    content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
    presets: [require("nativewind/preset")],
    theme: {
        fontFamily: {
            itimRegular: ["Itim_400Regular"],
            interRegular: ["Inter_400Regular"],
            interMedium: ["Inter_500Medium"],
            interSemibold: ["Inter_600SemiBold"],
            interBold: ["Inter_700Bold"],
        },
        extend: {
            colors: {
                primary: "#9976A7",
                secondary: "#E1699D",
            }
        },
    },
    plugins: [],
}