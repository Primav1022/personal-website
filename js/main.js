document.addEventListener('DOMContentLoaded', function () {
    // 隐藏旧版预加载器（由新版流光白纱转场统一接管）
    const oldPreloader = document.querySelector('.preloader');
    if (oldPreloader) {
        oldPreloader.style.display = 'none';
    }

    // 添加 Sticky Sidebar 功能
    function stickySidebar() {
        const containerEl = document.querySelector('.left-sidebar');
        if (!containerEl) return;
        const containerRect = containerEl.getBoundingClientRect();
        const headerHeight = 100;

        let lastScrollTop = 0;
        let ticking = false;

        function updateSticky() {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            const direction = scrollTop > lastScrollTop ? 'down' : 'up';

            if (window.innerWidth > 768) {
                const containerHeight = containerEl.offsetHeight;
                const windowHeight = window.innerHeight;
                const sidebarFits = containerHeight <= windowHeight;

                if (sidebarFits) {
                    if (scrollTop >= headerHeight) {
                        gsap.to(containerEl, {
                            duration: 0.3,
                            y: headerHeight - containerRect.top,
                            ease: 'power2.out'
                        });
                    } else {
                        gsap.to(containerEl, {
                            duration: 0.3,
                            y: 0,
                            ease: 'power2.out'
                        });
                    }
                } else {
                    const maxScroll = containerHeight - windowHeight;

                    if (direction === 'down' && scrollTop > lastScrollTop) {
                        gsap.to(containerEl, {
                            duration: 0.3,
                            y: Math.max(-maxScroll, headerHeight - containerRect.top - scrollTop),
                            ease: 'power2.out'
                        });
                    } else if (direction === 'up' && scrollTop < lastScrollTop) {
                        gsap.to(containerEl, {
                            duration: 0.3,
                            y: Math.min(0, headerHeight - containerRect.top),
                            ease: 'power2.out'
                        });
                    }
                }
            } else {
                gsap.set(containerEl, { y: 0 });
            }

            lastScrollTop = scrollTop;
            ticking = false;
        }

        window.addEventListener('scroll', function () {
            if (!ticking) {
                window.requestAnimationFrame(function () {
                    updateSticky();
                });
                ticking = true;
            }
        });

        window.addEventListener('resize', function () {
            if (!ticking) {
                window.requestAnimationFrame(function () {
                    updateSticky();
                });
                ticking = true;
            }
        });

        updateSticky();
    }

    stickySidebar();
});

// 动画相关函数
const siteAnimations = {
    slideIn: function (element, direction, delay) {
        anime({
            targets: element,
            translateX: direction === 'left' ? [-100, 0] : [100, 0],
            opacity: [0, 1],
            duration: 1000,
            delay: delay,
            easing: 'easeOutExpo'
        });
    },

    fadeIn: function (element, delay) {
        anime({
            targets: element,
            opacity: [0, 1],
            duration: 1000,
            delay: delay,
            easing: 'easeOutExpo'
        });
    }
};



$(document).ready(function () {

    'use strict';

    /*-----------------------------------------------------------------
      Switch categories & Filter mobile
    -------------------------------------------------------------------*/

    $('.select').on('click', '.placeholder', function () {
        var parent = $(this).closest('.select');
        if (!parent.hasClass('is-open')) {
            parent.addClass('is-open');
            $('.select.is-open').not(parent).removeClass('is-open');
        } else {
            parent.removeClass('is-open');
        }
    }).on('click', 'ul>li', function () {
        var parent = $(this).closest('.select');
        parent.removeClass('is-open').find('.placeholder').text($(this).text());
        parent.find('input[type=hidden]').attr('value', $(this).attr('data-value'));

        $('.filter__item').removeClass('active');
        $(this).addClass('active');
        var selector = $(this).attr('data-filter');

        $('.js-filter-container').isotope({
            filter: selector
        });
        return false;
    });


    /*-----------------------------------------------------------------
      Masonry
    -------------------------------------------------------------------*/

    // Portfolio
    var $portfolioMasonry = $('.js-masonry').isotope({
        itemSelector: '.gallery-grid__item',
        layoutMode: 'fitRows',
        percentPosition: true,
        transitionDuration: '0.5s',
        hiddenStyle: {
            opacity: 0,
            transform: 'scale(0.001)'
        },
        visibleStyle: {
            opacity: 1,
            transform: 'scale(1)'
        },
        fitRows: {
            gutter: '.gutter-sizer'
        },
        masonry: {
            columnWidth: '.gallery-grid__item',
            gutter: '.gutter-sizer',
            isAnimated: true
        }
    });

    $portfolioMasonry.imagesLoaded().progress(function () {
        $portfolioMasonry.isotope({
            columnWidth: '.gallery-grid__item',
            gutter: '.gutter-sizer',
            isAnimated: true,
            layoutMode: 'fitRows',
            fitRows: {
                gutter: '.gutter-sizer'
            }
        });
    });



    /*-----------------------------------------------------------------
      mediumZoom
    -------------------------------------------------------------------*/

    mediumZoom('[data-zoom]', {
        margin: 30
    });

});