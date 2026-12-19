module.exports = function swkEaseLoader(source) {
    return String(source).replaceAll('easy-in-out', 'ease-in-out');
};
